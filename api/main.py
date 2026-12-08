import asyncio
import os
from functools import lru_cache
from typing import Annotated, Any, Literal
from urllib.parse import quote

import anthropic
import jwt
from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, status
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

import attachments
import db
import memory
import retrieval

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
if not SUPABASE_URL:
    raise RuntimeError(
        "SUPABASE_URL is not set. Run the API with: uv run --env-file .env fastapi dev"
    )

# Only /chat needs this one, so a missing key is that route's problem, not the
# whole service's.
ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY")

ISSUER = f"{SUPABASE_URL}/auth/v1"

app = FastAPI()

# auto_error=False so a missing header returns our own 401 with a
# WWW-Authenticate challenge rather than FastAPI's bare 403.
bearer_scheme = HTTPBearer(auto_error=False)


@lru_cache
def jwks_client() -> jwt.PyJWKClient:
    # Supabase signs access tokens with a rotating asymmetric key and publishes
    # the public half here, so verification needs no shared secret. The client
    # caches the key set between requests.
    return jwt.PyJWKClient(f"{ISSUER}/.well-known/jwks.json")


def current_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(bearer_scheme)
    ],
) -> dict[str, Any]:
    """Verified claims from the caller's Supabase access token."""
    unauthorized = lambda detail: HTTPException(  # noqa: E731
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None:
        raise unauthorized("Missing bearer token.")

    token = credentials.credentials
    try:
        signing_key = jwks_client().get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "RS256"],
            audience="authenticated",
            issuer=ISSUER,
        )
    except (jwt.PyJWTError, jwt.PyJWKClientError) as exc:
        raise unauthorized(f"Invalid token: {exc}") from exc


CurrentUser = Annotated[dict[str, Any], Depends(current_user)]


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/me")
def me(user: CurrentUser):
    return {
        "user_id": user["sub"],
        "email": user.get("email"),
        "role": user.get("role"),
    }


# The models a caller may pick. An allowlist, not a free-form string: the
# model id goes straight into a billed API call.
MODELS = {"claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"}
DEFAULT_MODEL = "claude-opus-5-5"

# Whether to search is the model's decision, made as part of a reply it is
# already generating: on the questions that need no documents it simply does
# not call this, which costs nothing, where a search run on every message costs
# about a second. Writing the query is part of the same decision, and that is
# the half a classifier cannot do - "and how often?" only becomes a searchable
# query once the conversation is read.
SEARCH_TOOL = {
    "name": "search_documents",
    "description": (
        "Search the documents this user has uploaded but has not attached to "
        "this conversation: their own runbooks, logs, spreadsheets, notes and "
        "reports. Use it whenever answering might depend on their files rather "
        "than on general knowledge, and say which file an answer came from. "
        "Write the query as the words you would expect to find in the "
        "document, not as the user phrased it: resolve pronouns and follow-ups "
        "against the conversation first, so \"and how often?\" becomes the "
        "subject it refers to."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "What to look for, in the document's own words.",
            }
        },
        "required": ["query"],
        "additionalProperties": False,
    },
    # The input goes straight into a search, so it should arrive schema-valid.
    "strict": True,
}

# One search is the expected case; the cap is here so a model that keeps
# rephrasing cannot bill the user for an unbounded number of them.
MAX_TOOL_TURNS = 3


class Attachment(BaseModel):
    key: str = Field(max_length=500)
    name: str = Field(max_length=300)
    mime: str = Field(max_length=200)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    # May be empty when the message is only files.
    content: str = Field(default="", max_length=50_000)
    attachments: list[Attachment] = Field(default_factory=list, max_length=10)


class ChatRequest(BaseModel):
    # The browser owns the transcript, so these are the caps that keep one
    # request from running up an unbounded bill.
    messages: list[ChatMessage] = Field(min_length=1, max_length=100)
    model: str = DEFAULT_MODEL
    # A skill the user named with `/`. Just the name: the instructions are read
    # from their own row, so this cannot be used to inject a prompt.
    skill: str | None = Field(default=None, max_length=200)


class ExtractRequest(BaseModel):
    user: str = Field(max_length=50_000)
    assistant: str = Field(max_length=50_000)


class UploadRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=300)
    content_type: str = Field(min_length=1, max_length=200)


class IndexRequest(BaseModel):
    key: str = Field(max_length=500)
    name: str = Field(max_length=300)
    mime: str = Field(max_length=200)


@lru_cache
def anthropic_client() -> anthropic.AsyncAnthropic:
    return anthropic.AsyncAnthropic()


@lru_cache
def planner_client() -> anthropic.Anthropic:
    """Sync, because the planner runs in a worker thread beside the other
    blocking preparation rather than concurrently with it."""
    return anthropic.Anthropic()


@app.post("/uploads")
def create_upload(body: UploadRequest, user: CurrentUser):
    """A presigned form the browser posts a file to, without it passing here."""
    return attachments.presign_upload(user["sub"], body.filename, body.content_type)


@app.post("/documents", status_code=status.HTTP_202_ACCEPTED)
def index_document(body: IndexRequest, user: CurrentUser, background: BackgroundTasks):
    """Make an uploaded file searchable from the user's later conversations.

    Returns as soon as the work is queued. Nothing in the UI waits on it: a
    file attached to the current chat is sent whole regardless, and indexing
    only matters for the chats that come after.
    """
    if not attachments.owned_by(body.key, user["sub"]):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not your file."
        )
    if not retrieval.enabled():
        return {"queued": False, "reason": "Retrieval is not configured."}
    background.add_task(
        retrieval.index, user["sub"], body.key, body.name, body.mime
    )
    return {"queued": True}


@app.get("/uploads/download")
def download_url(key: str, user: CurrentUser):
    if not attachments.owned_by(key, user["sub"]):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not your file."
        )
    return {"url": attachments.presign_download(key)}


def build_messages(
    messages: list[ChatMessage], user_id: str
) -> list[dict[str, Any]]:
    """Turn the transcript into Anthropic content blocks, files included.

    Blocking: it reads every attachment out of object storage. Call it off the
    event loop.
    """
    total_bytes = 0
    built: list[dict[str, Any]] = []

    for message in messages:
        blocks: list[dict[str, Any]] = []
        for attachment in message.attachments:
            # The key carries its owner, so this needs no database lookup.
            if not attachments.owned_by(attachment.key, user_id):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="That attachment is not yours.",
                )
            data = attachments.fetch(attachment.key)
            total_bytes += len(data)
            if total_bytes > attachments.MAX_REQUEST_BYTES:
                raise HTTPException(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    detail="Those attachments are too large to send together.",
                )
            blocks += attachments.blocks_for(
                attachment.name, attachment.mime, data
            )

        # Files first, then the question about them: Anthropic's own guidance
        # for documents, and it reads better to the model.
        if message.content.strip():
            blocks.append({"type": "text", "text": message.content})
        if not blocks:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="A message needs text or an attachment.",
            )
        built.append({"role": message.role, "content": blocks})

    return built


def run_search(user_id: str, query: str, attached: tuple[str, ...]) -> str:
    """The search tool's result.

    Files attached to this conversation are excluded: they are already being
    sent whole, and a retrieved fragment of one would only be a worse copy.
    Blocking; call it off the event loop.
    """
    return retrieval.passages_as_text(retrieval.search(user_id, query, attached))


def recall(
    messages: list[ChatMessage], user_id: str, named_skill: str | None
) -> tuple[str, str | None, dict[str, str] | None]:
    """The system prompt for this turn, the skill it used, and history to cite.

    Blocking: four HTTP calls and one cheap model call. Call it off the event
    loop. Returns the plain prompt when memory is unconfigured, so the chat
    behaves exactly as it did before memory existed.
    """
    if not db.enabled():
        return memory.BASE, None, None

    custom = db.system_prompt(user_id)
    facts = db.memories(user_id)
    skills = db.skills(user_id)
    by_name = {skill["name"]: skill for skill in skills}

    last = messages[-1]
    question = last.content if last.role == "user" else ""

    # The planner answers two questions off one sentence: which skill applies,
    # and what slice of the user's past is being asked about. Skipped when
    # there is nothing for it to decide.
    routed: dict[str, Any] = {"skill": None, "since": None, "until": None, "find": None}
    if question.strip() and (skills or not named_skill):
        routed = memory.plan(planner_client(), question, skills)

    # A skill the user typed wins over one the planner guessed, and a name that
    # is not theirs is simply not a skill.
    skill = by_name.get(named_skill) if named_skill else by_name.get(routed["skill"])

    history = None
    if routed["since"] or routed["until"] or routed["find"]:
        rows = db.events(
            user_id,
            since=routed["since"],
            until=routed["until"],
            contains=routed["find"],
        )
        if rows:
            history = memory.events_block(rows)

    return memory.build_system(custom, facts, skill), (skill or {}).get("name"), history


@app.post("/memory", status_code=status.HTTP_202_ACCEPTED)
def remember(body: ExtractRequest, user: CurrentUser, background: BackgroundTasks):
    """Keep whatever one exchange said durably about the user.

    Returns as soon as the work is queued: nothing in the UI waits on it, and a
    fact learned a second late is a fact learned.
    """
    if not db.enabled() or not ANTHROPIC_API_KEY:
        return {"queued": False}

    def work() -> None:
        facts = memory.extract(planner_client(), body.user, body.assistant)
        db.add_memories(user["sub"], facts)

    background.add_task(work)
    return {"queued": True}


@app.post("/chat")
async def chat(body: ChatRequest, user: CurrentUser) -> StreamingResponse:
    """Stream Claude's reply to a transcript as plain text.

    Nothing is persisted here: the browser writes both sides of the
    conversation to Supabase, where row-level security already scopes them to
    the signed-in user.
    """

    if body.model not in MODELS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Unknown model. Pick one of: {', '.join(sorted(MODELS))}.",
        )

    if not ANTHROPIC_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ANTHROPIC_API_KEY is not set. See api/.env.example.",
        )

    # Reading attachments happens before the response starts, so a missing or
    # forbidden file is a real status code rather than text inside a 200.
    model_messages = await asyncio.to_thread(build_messages, body.messages, user["sub"])

    attached = tuple(
        attachment.key
        for message in body.messages
        for attachment in message.attachments
    )

    # The gate in front of the model's own judgement: somebody with nothing
    # indexed is not offered the tool, so they never spend a turn on it. A
    # store that is down simply means no tool, not no answer.
    try:
        offer_search = await asyncio.to_thread(retrieval.has_documents, user["sub"])
    except Exception:
        offer_search = False

    # Same bargain as retrieval: memory that cannot be read costs a less
    # personal answer, not the answer.
    try:
        system, skill_used, history = await asyncio.to_thread(
            recall, body.messages, user["sub"], body.skill
        )
    except Exception:
        system, skill_used, history = memory.BASE, None, None
    if history:
        model_messages[-1]["content"].insert(0, history)

    async def tokens():
        conversation: list[Any] = list(model_messages)
        try:
            for _ in range(MAX_TOOL_TURNS):
                async with anthropic_client().beta.messages.stream(
                    model=body.model,
                    max_tokens=16_000,
                    system=system,
                    # Documents are re-sent every turn; at cache-read prices
                    # that costs a twentieth of sending them fresh each time.
                    cache_control={"type": "ephemeral"},
                    # Chat answers do not need deep reasoning; thinking is
                    # always on for this model, so effort is the only dial.
                    output_config={"effort": "low"},
                    # A safety decline is retried on another model inside the call.
                    betas=["server-side-fallback-2026-07-01"],
                    fallbacks="default",
                    messages=conversation,
                    **({"tools": [SEARCH_TOOL]} if offer_search else {}),
                ) as stream:
                    async for text in stream.text_stream:
                        yield text
                    reply = await stream.get_final_message()

                searches = [
                    block for block in reply.content if block.type == "tool_use"
                ]
                if not searches:
                    return

                conversation.append({"role": "assistant", "content": reply.content})
                # Every result goes back in one user message: splitting them
                # teaches the model to stop asking for more than one at a time.
                conversation.append(
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "tool_result",
                                "tool_use_id": search.id,
                                "content": await asyncio.to_thread(
                                    run_search,
                                    user["sub"],
                                    (search.input or {}).get("query", ""),
                                    attached,
                                ),
                            }
                            for search in searches
                        ],
                    }
                )
        except anthropic.APIError as exc:
            # shortcut: the 200 and its first bytes are already out, so a
            # mid-stream failure can only reach the browser as text. Switch to
            # SSE framing if the client needs to tell prose from an error.
            yield f"\n\n[frostai could not finish this reply: {type(exc).__name__}]"

    # The skill cannot go in the body: the body is the reply, byte for byte, and
    # the UI has to name the skill before the first token arrives. Percent-encoded
    # because a header is latin-1 and a skill name is whatever the user typed.
    headers = {"X-Skill": quote(skill_used)} if skill_used else {}
    return StreamingResponse(
        tokens(), media_type="text/plain; charset=utf-8", headers=headers
    )
