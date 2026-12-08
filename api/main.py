import os
from functools import lru_cache
from typing import Annotated, Any, Literal

import anthropic
import jwt
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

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


MODEL = "claude-opus-5-5"
SYSTEM = (
    "You are frostai, a helpful assistant in a chat app. "
    "Answer directly and keep it as short as the question allows. "
    "Use Markdown for code and lists."
)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=50_000)


class ChatRequest(BaseModel):
    # The browser owns the transcript, so these are the caps that keep one
    # request from running up an unbounded bill.
    messages: list[ChatMessage] = Field(min_length=1, max_length=100)


@lru_cache
def anthropic_client() -> anthropic.AsyncAnthropic:
    return anthropic.AsyncAnthropic()


@app.post("/chat")
async def chat(body: ChatRequest, user: CurrentUser) -> StreamingResponse:
    """Stream Claude's reply to a transcript as plain text.

    Nothing is persisted here: the browser writes both sides of the
    conversation to Supabase, where row-level security already scopes them to
    the signed-in user.
    """

    if not ANTHROPIC_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ANTHROPIC_API_KEY is not set. See api/.env.example.",
        )

    async def tokens():
        try:
            async with anthropic_client().beta.messages.stream(
                model=MODEL,
                max_tokens=16_000,
                system=SYSTEM,
                # Chat answers do not need deep reasoning; thinking is always on
                # for this model, so effort is the only dial.
                output_config={"effort": "low"},
                # A safety decline is retried on another model inside the call.
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                messages=[message.model_dump() for message in body.messages],
            ) as stream:
                async for text in stream.text_stream:
                    yield text
        except anthropic.APIError as exc:
            # shortcut: the 200 and its first bytes are already out, so a
            # mid-stream failure can only reach the browser as text. Switch to
            # SSE framing if the client needs to tell prose from an error.
            yield f"\n\n[frostai could not finish this reply: {type(exc).__name__}]"

    return StreamingResponse(tokens(), media_type="text/plain; charset=utf-8")
