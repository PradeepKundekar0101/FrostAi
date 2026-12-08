"""The parts of retrieval that branch, with no Qdrant or Voyage to talk to.

Chunking and point ids are pure. Search is not, but what matters about it -
that every query is scoped to one user, and that weak matches are dropped - is
worth holding in place, so the two clients are faked.
"""

import io

import pytest
from qdrant_client import models

import attachments as attachments_module
import retrieval
from attachments import text_for_index

USER = "11111111-1111-1111-1111-111111111111"
OTHER = "22222222-2222-2222-2222-222222222222"


# --- chunking ------------------------------------------------------------


def test_short_text_is_one_chunk():
    assert retrieval.chunk("A short note about nothing.") == [
        "A short note about nothing."
    ]


def test_empty_text_yields_nothing():
    assert retrieval.chunk("") == []
    assert retrieval.chunk("   \n\n  \n") == []


def test_paragraphs_pack_into_windows():
    paragraph = "x" * 400
    chunks = retrieval.chunk("\n\n".join([paragraph] * 10))
    assert len(chunks) > 1
    # Every piece of the document survives somewhere.
    assert sum(c.count("x") for c in chunks) >= 4_000


def test_chunks_overlap_so_a_boundary_sentence_stays_whole():
    chunks = retrieval.chunk("\n\n".join(f"paragraph {i} " + "y" * 380 for i in range(8)))
    assert len(chunks) > 1
    # The tail of one chunk reappears at the head of the next.
    assert chunks[0][-retrieval.CHUNK_OVERLAP :] in chunks[1]


def test_one_giant_paragraph_is_cut_on_length():
    # A minified file or a single enormous log line has no blank line to split
    # on, so size is the only boundary available.
    chunks = retrieval.chunk("z" * (retrieval.CHUNK_CHARS * 3))
    assert len(chunks) >= 3
    assert all(len(c) <= retrieval.CHUNK_CHARS * 2 for c in chunks)


def test_chunk_count_is_capped():
    chunks = retrieval.chunk("\n\n".join(["word " * 300] * 5_000))
    assert len(chunks) == retrieval.MAX_CHUNKS


# --- point ids -----------------------------------------------------------


def test_point_id_is_stable_so_reindexing_replaces():
    assert retrieval.point_id("u/a/1/f.txt", 3) == retrieval.point_id("u/a/1/f.txt", 3)


def test_point_id_differs_per_chunk_and_per_file():
    assert retrieval.point_id("u/a/1/f.txt", 0) != retrieval.point_id("u/a/1/f.txt", 1)
    assert retrieval.point_id("u/a/1/f.txt", 0) != retrieval.point_id("u/a/2/f.txt", 0)


# --- what reaches the index ----------------------------------------------


def test_images_and_media_are_not_indexed():
    assert text_for_index("photo.png", "image/png", b"\x89PNG") is None
    assert text_for_index("clip.mp4", "video/mp4", b"\x00\x00") is None
    assert text_for_index("voice.m4a", "audio/mp4", b"\x00\x00") is None


def test_text_is_indexed_as_itself():
    assert text_for_index("app.log", "text/plain", b"ERROR disk full") == (
        "ERROR disk full"
    )


def test_undecodable_bytes_are_skipped_not_raised():
    assert text_for_index("blob.bin", "application/octet-stream", b"\xff\xfe\x00") is None


def test_spreadsheet_becomes_csv():
    openpyxl = pytest.importorskip("openpyxl")
    workbook = openpyxl.Workbook()
    sheet = workbook.active
    sheet.append(["region", "revenue"])
    sheet.append(["EMEA", 210500])
    buffer = io.BytesIO()
    workbook.save(buffer)

    text = text_for_index(
        "sales.xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        buffer.getvalue(),
    )
    assert "EMEA" in text and "210500" in text


def test_a_pdf_that_cannot_be_parsed_is_skipped_not_raised():
    assert text_for_index("broken.pdf", "application/pdf", b"not really a pdf") is None


# --- search --------------------------------------------------------------


class FakePoint:
    def __init__(self, text, name="doc.txt", key="u/x/1/doc.txt"):
        self.payload = {"text": text, "name": name, "key": key}


class FakeResult:
    def __init__(self, index, document, relevance_score):
        self.index = index
        self.document = document
        self.relevance_score = relevance_score


class FakeVoyage:
    def __init__(self, scores):
        self.scores = scores

    def embed(self, texts, model, input_type):
        # Width does not matter here: no Qdrant is listening.
        return type("E", (), {"embeddings": [[0.0, 0.0, 0.0]] * len(texts)})()

    def rerank(self, query, documents, model, top_k=None):
        results = [
            FakeResult(i, documents[i], self.scores[i]) for i in range(len(documents))
        ]
        results.sort(key=lambda r: -r.relevance_score)
        return type("R", (), {"results": results[: top_k or len(results)]})()


class FakeQdrant:
    def __init__(self, points):
        self.points = points
        self.last_filter = None

    def query_points(self, **kwargs):
        self.last_filter = kwargs["query_filter"]
        return type("P", (), {"points": self.points})()


@pytest.fixture
def wired(monkeypatch):
    """retrieval with both clients faked and the feature switched on."""
    monkeypatch.setattr(retrieval, "enabled", lambda: True)
    monkeypatch.setattr(retrieval, "ensure_collection", lambda: None)

    def install(points, scores):
        qdrant, voyage = FakeQdrant(points), FakeVoyage(scores)
        monkeypatch.setattr(retrieval, "client", lambda: qdrant)
        monkeypatch.setattr(retrieval, "voyage", lambda: voyage)
        return qdrant

    return install


def test_every_query_is_scoped_to_the_caller(wired):
    qdrant = wired([FakePoint("anything")], [0.9])
    retrieval.search(USER, "where is the invoice")

    conditions = qdrant.last_filter.must
    assert len(conditions) == 1
    assert conditions[0].key == "user_id"
    assert conditions[0].match.value == USER
    # And not the other user's.
    assert conditions[0].match.value != OTHER


def test_attached_files_are_excluded_from_results(wired):
    qdrant = wired([FakePoint("anything")], [0.9])
    retrieval.search(USER, "what is in the log", ("u/x/1/ingest.log",))

    excluded = qdrant.last_filter.must_not
    assert len(excluded) == 1
    assert excluded[0].key == "key"
    assert excluded[0].match.any == ["u/x/1/ingest.log"]


def test_nothing_attached_means_no_exclusion(wired):
    qdrant = wired([FakePoint("anything")], [0.9])
    retrieval.search(USER, "a question")
    assert qdrant.last_filter.must_not == []


def test_weak_matches_are_dropped(wired):
    wired(
        [FakePoint("a strong match"), FakePoint("a weak one")],
        [0.95, retrieval.MIN_RELEVANCE - 0.1],
    )
    passages = retrieval.search(USER, "the question")
    assert [p["text"] for p in passages] == ["a strong match"]


def test_a_question_matching_nothing_returns_nothing(wired):
    wired([FakePoint("unrelated")], [0.05])
    assert retrieval.search(USER, "hi") == []


def test_results_carry_the_file_they_came_from(wired):
    wired([FakePoint("the passage", name="handbook.pdf", key="u/x/9/handbook.pdf")], [0.9])
    passage = retrieval.search(USER, "policy")[0]
    assert passage["name"] == "handbook.pdf"
    assert passage["key"] == "u/x/9/handbook.pdf"


def test_blank_question_never_reaches_the_store(wired):
    qdrant = wired([FakePoint("anything")], [0.9])
    assert retrieval.search(USER, "   ") == []
    assert qdrant.last_filter is None


def test_disabled_retrieval_is_silent(monkeypatch):
    monkeypatch.setattr(retrieval, "enabled", lambda: False)
    assert retrieval.search(USER, "a real question") == []


# --- the tool result -----------------------------------------------------


def test_passages_name_each_source():
    text = retrieval.passages_as_text(
        [
            {"name": "runbook.md", "key": "k1", "text": "restart the worker", "score": 0.9},
            {"name": "sales.xlsx", "key": "k2", "text": "EMEA 210500", "score": 0.8},
        ]
    )
    assert 'from="runbook.md"' in text
    assert 'from="sales.xlsx"' in text
    assert "restart the worker" in text


def test_no_passages_says_so_rather_than_returning_empty():
    # An empty tool result reads to the model as a broken tool. It should read
    # as an answered question with a negative answer.
    text = retrieval.passages_as_text([])
    assert text.strip()
    assert "No passages" in text


# --- the gate in front of the model --------------------------------------


class CountingQdrant:
    def __init__(self, count):
        self.count_value = count
        self.calls = 0

    def count(self, collection, count_filter=None, exact=True):
        self.calls += 1
        self.last_filter = count_filter
        return type("C", (), {"count": self.count_value})()


@pytest.fixture
def gated(monkeypatch):
    monkeypatch.setattr(retrieval, "enabled", lambda: True)
    monkeypatch.setattr(retrieval, "ensure_collection", lambda: None)
    monkeypatch.setattr(retrieval, "_has_docs", {})

    def install(count):
        qdrant = CountingQdrant(count)
        monkeypatch.setattr(retrieval, "client", lambda: qdrant)
        return qdrant

    return install


def test_a_user_with_no_documents_is_not_offered_the_tool(gated):
    gated(0)
    assert retrieval.has_documents(USER) is False


def test_a_user_with_documents_is(gated):
    gated(12)
    assert retrieval.has_documents(USER) is True


def test_the_gate_is_scoped_to_one_user(gated):
    qdrant = gated(3)
    retrieval.has_documents(USER)
    condition = qdrant.last_filter.must[0]
    assert condition.key == "user_id"
    assert condition.match.value == USER


def test_the_answer_is_cached_so_it_is_not_a_round_trip_per_message(gated):
    qdrant = gated(5)
    for _ in range(4):
        retrieval.has_documents(USER)
    assert qdrant.calls == 1


def test_indexing_opens_the_gate_without_another_round_trip(gated, monkeypatch):
    qdrant = gated(0)
    assert retrieval.has_documents(USER) is False

    # A first upload has to take effect immediately, not at the end of the TTL.
    monkeypatch.setattr(retrieval, "_embed", lambda texts, kind: [[0.0]] * len(texts))
    monkeypatch.setattr(attachments_module, "fetch", lambda key: b"some text to index")
    qdrant.upsert = lambda **kwargs: None
    retrieval.index(USER, f"u/{USER}/1/notes.txt", "notes.txt", "text/plain")

    assert retrieval.has_documents(USER) is True


def test_disabled_retrieval_offers_nothing(monkeypatch):
    monkeypatch.setattr(retrieval, "enabled", lambda: False)
    assert retrieval.has_documents(USER) is False
