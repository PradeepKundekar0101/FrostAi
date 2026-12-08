"""Searching the documents a user has uploaded but not attached to this chat.

Every chunk lives in one Qdrant collection with two vectors side by side: a
dense one from Voyage and a BM25 sparse one Qdrant computes itself. A query
runs both and Qdrant fuses the two rankings with RRF, which compares only
positions, so a cosine similarity and a BM25 score never have to be put on the
same scale. A reranker then reads the question and the surviving chunks
together and orders them properly.

Every point carries its owner and every query filters on it. That payload
filter is the whole tenancy boundary, so it belongs in the one function that
builds a query and nowhere else.

Retrieval is optional: with QDRANT_URL or VOYAGE_API_KEY unset the chat works
exactly as it did before, on attachments alone.
"""

import os
import re
import time
import uuid
from functools import lru_cache
from typing import Any

import voyageai
from qdrant_client import QdrantClient, models

import attachments

QDRANT_URL = os.environ.get("QDRANT_URL", "")
QDRANT_API_KEY = os.environ.get("QDRANT_API_KEY") or None
VOYAGE_API_KEY = os.environ.get("VOYAGE_API_KEY", "")

COLLECTION = "frostai_chunks"

# Anthropic has no embeddings endpoint; Voyage is the provider its own docs
# point to. voyage-4 returns 1024 dimensions by default, but the dimension the
# collection is built with is asked of the model rather than assumed.
EMBED_MODEL = os.environ.get("EMBEDDING_MODEL") or "voyage-4"
RERANK_MODEL = "rerank-2.5"

# Big enough to hold an argument, small enough that a hit is mostly the thing
# you searched for.
CHUNK_CHARS = 1_500
CHUNK_OVERLAP = 200
# A guard against one pathological upload filling the collection.
MAX_CHUNKS = 2_000
# Voyage takes up to 1000 texts per call; stay well under it.
EMBED_BATCH = 128

# What each retriever contributes before fusion, and what survives reranking.
CANDIDATES = 40
TOP_K = 6
# Below this the reranker is telling us the chunk does not answer the question.
# Without a floor every "hi" would drag six random passages into the prompt.
MIN_RELEVANCE = 0.4


def enabled() -> bool:
    return bool(QDRANT_URL and VOYAGE_API_KEY)


@lru_cache
def client() -> QdrantClient:
    return QdrantClient(url=QDRANT_URL, api_key=QDRANT_API_KEY, timeout=30)


@lru_cache
def voyage() -> voyageai.Client:
    return voyageai.Client(api_key=VOYAGE_API_KEY, max_retries=2, timeout=30)


_collection_ready = False


@lru_cache
def embed_dim() -> int:
    """How wide this model's vectors are, asked of the model itself.

    EMBEDDING_MODEL is configurable and different Voyage models return
    different widths, so hardcoding one would mean a changed model silently
    failing every upsert against a collection built for the old one.
    """
    return len(_embed(["dimension probe"], "document")[0])


def ensure_collection() -> None:
    global _collection_ready
    if _collection_ready:
        return

    if client().collection_exists(COLLECTION):
        existing = client().get_collection(COLLECTION).config.params.vectors["dense"].size
        if existing != embed_dim():
            raise RuntimeError(
                f"Collection {COLLECTION!r} holds {existing}-dimension vectors, "
                f"but {EMBED_MODEL} produces {embed_dim()}. Vectors from two "
                f"models cannot share a collection: either set EMBEDDING_MODEL "
                f"back, or drop the collection and re-index."
            )
    else:
        client().create_collection(
            collection_name=COLLECTION,
            vectors_config={
                "dense": models.VectorParams(
                    size=embed_dim(), distance=models.Distance.COSINE
                )
            },
            # The IDF modifier is what makes this BM25 rather than raw term
            # frequency: without it a common word weighs as much as a rare
            # identifier, which is the half of the query that matters.
            sparse_vectors_config={
                "bm25": models.SparseVectorParams(modifier=models.Modifier.IDF)
            },
        )
        # Every query filters on user_id, so Qdrant should store each owner's
        # points together rather than scan the collection and discard.
        client().create_payload_index(
            collection_name=COLLECTION,
            field_name="user_id",
            field_schema=models.KeywordIndexParams(
                type=models.KeywordIndexType.KEYWORD, is_tenant=True
            ),
        )

    _collection_ready = True


# user_id -> (has documents, when we looked). index() sets it directly, so the
# only way to be stale is a second worker process that has not looked since;
# the TTL bounds how long that can last.
_has_docs: dict[str, tuple[bool, float]] = {}
_HAS_DOCS_TTL = 300.0


def has_documents(user_id: str) -> bool:
    """Whether this user has anything indexed at all.

    The cheapest routing decision there is, and one that cannot be wrong:
    somebody who has never uploaded a file has nothing for the search tool to
    find, so they should not be offered it and should not spend a turn of the
    model's attention deciding about it.
    """
    if not enabled():
        return False

    cached = _has_docs.get(user_id)
    if cached and time.monotonic() - cached[1] < _HAS_DOCS_TTL:
        return cached[0]

    ensure_collection()
    found = (
        client()
        .count(
            COLLECTION,
            count_filter=models.Filter(
                must=[
                    models.FieldCondition(
                        key="user_id", match=models.MatchValue(value=user_id)
                    )
                ]
            ),
            # Only the zero/non-zero distinction matters, so an estimate is fine.
            exact=False,
        )
        .count
        > 0
    )
    _has_docs[user_id] = (found, time.monotonic())
    return found


def chunk(text: str) -> list[str]:
    """Windows over a document that try not to mix two subjects.

    A heading is a harder boundary than a blank line, so sections are split
    first and packed separately: without that, a runbook's four short sections
    land in one chunk and every hit is the answer plus three unrelated topics.
    A document with no headings, such as a log or a CSV, is unaffected.
    """
    sections = re.split(r"\n(?=#{1,6} )", text)
    return [c for section in sections for c in _pack(section)][:MAX_CHUNKS]


def _pack(text: str) -> list[str]:
    """Paragraph-aware windows over one section.

    Chunks overlap so that a sentence falling on a boundary is still intact in
    one of the two.
    """
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]

    pieces: list[str] = []
    for paragraph in paragraphs:
        # A paragraph longer than a whole chunk (a minified file, one enormous
        # log line) offers no boundary to respect, so cut it on length alone.
        while len(paragraph) > CHUNK_CHARS:
            pieces.append(paragraph[:CHUNK_CHARS])
            paragraph = paragraph[CHUNK_CHARS - CHUNK_OVERLAP :]
        pieces.append(paragraph)

    chunks: list[str] = []
    current = ""
    for piece in pieces:
        if current and len(current) + len(piece) + 2 > CHUNK_CHARS:
            chunks.append(current)
            current = f"{current[-CHUNK_OVERLAP:]}\n\n{piece}"
        else:
            current = f"{current}\n\n{piece}" if current else piece
    if current.strip():
        chunks.append(current)

    return chunks


def _embed(texts: list[str], input_type: str) -> list[list[float]]:
    out: list[list[float]] = []
    for start in range(0, len(texts), EMBED_BATCH):
        batch = texts[start : start + EMBED_BATCH]
        out += voyage().embed(batch, model=EMBED_MODEL, input_type=input_type).embeddings
    return out


def point_id(key: str, index: int) -> str:
    # Derived from the object key, so re-indexing the same file overwrites its
    # chunks instead of leaving a second copy behind.
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f"{key}#{index}"))


def index(user_id: str, key: str, name: str, mime: str) -> int:
    """Read one uploaded file out of object storage and make it searchable.

    Returns the number of chunks written; zero means there was no text in it.
    Runs in the background after an upload, so it raises nothing the caller
    needs: a file that fails to index is a file that does not turn up in
    search.
    """
    if not enabled():
        return 0

    text = attachments.text_for_index(name, mime, attachments.fetch(key))
    if not text or not text.strip():
        return 0

    chunks = chunk(text)
    if not chunks:
        return 0

    vectors = _embed(chunks, "document")
    ensure_collection()
    client().upsert(
        collection_name=COLLECTION,
        points=[
            models.PointStruct(
                id=point_id(key, i),
                vector={
                    "dense": vectors[i],
                    # Qdrant computes the BM25 vector server side, so the
                    # sparse half needs no model of our own.
                    "bm25": models.Document(text=chunks[i], model="Qdrant/bm25"),
                },
                payload={
                    "user_id": user_id,
                    "key": key,
                    "name": name,
                    "chunk": i,
                    "text": chunks[i],
                },
            )
            for i in range(len(chunks))
        ],
        wait=True,
    )
    _has_docs[user_id] = (True, time.monotonic())
    return len(chunks)


def search(
    user_id: str, query: str, exclude_keys: tuple[str, ...] = ()
) -> list[dict[str, Any]]:
    """Passages from this user's documents that answer the question.

    exclude_keys drops files already attached to the conversation: those are
    sent whole, and a retrieved fragment of one would only be a worse copy.
    """
    if not enabled() or not query.strip():
        return []

    ensure_collection()

    conditions: list[Any] = [
        models.FieldCondition(key="user_id", match=models.MatchValue(value=user_id))
    ]
    must_not = (
        [models.FieldCondition(key="key", match=models.MatchAny(any=list(exclude_keys)))]
        if exclude_keys
        else []
    )

    found = client().query_points(
        collection_name=COLLECTION,
        prefetch=[
            models.Prefetch(
                query=_embed([query], "query")[0], using="dense", limit=CANDIDATES
            ),
            models.Prefetch(
                query=models.Document(text=query, model="Qdrant/bm25"),
                using="bm25",
                limit=CANDIDATES,
            ),
        ],
        # Rank fusion, not score fusion: it reads only where each chunk landed
        # in each list, so the two scales never have to be reconciled.
        query=models.FusionQuery(fusion=models.Fusion.RRF),
        query_filter=models.Filter(must=conditions, must_not=must_not),
        limit=CANDIDATES,
        with_payload=True,
    ).points

    if not found:
        return []

    ranked = voyage().rerank(
        query,
        [point.payload["text"] for point in found],
        model=RERANK_MODEL,
        top_k=TOP_K,
    )
    return [
        {
            "name": found[result.index].payload["name"],
            "key": found[result.index].payload["key"],
            "text": result.document,
            "score": result.relevance_score,
        }
        for result in ranked.results
        if result.relevance_score >= MIN_RELEVANCE
    ]


def passages_as_text(passages: list[dict[str, Any]]) -> str:
    """Search results as the model reads them, each tagged with its source.

    The file name is on every passage because the answer should be able to say
    where it came from: the user cannot see these, so an uncited claim is one
    they have no way to check.
    """
    if not passages:
        return "No passages in this user's documents match that query."
    return "\n\n".join(
        f'<passage from="{p["name"]}">\n{p["text"]}\n</passage>' for p in passages
    )
