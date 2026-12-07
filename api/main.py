import os
from functools import lru_cache
from typing import Annotated, Any

import jwt
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
if not SUPABASE_URL:
    raise RuntimeError(
        "SUPABASE_URL is not set. Run the API with: uv run --env-file .env fastapi dev"
    )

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
