"""The API's own reads of the user's tables, through PostgREST.

The browser owns most of the writing here and row-level security scopes it.
This module exists for the one thing the browser cannot do: assemble the system
prompt. Memory, skills and settings all have to be in front of the model before
the first token, and shipping every one of them up with every chat request
would put the user's whole memory in a request body on every turn.

It uses the service role key, which bypasses row-level security. So the
tenancy boundary is not the database's here, it is `_get`: every query goes
through it and every query carries `user_id=eq.<sub>` from the caller's
verified token. Nothing else in this module builds a URL.

Unconfigured, `enabled()` is false and the chat runs with no memory at all,
exactly as it did before any of this existed.
"""

import os
from datetime import date, timedelta
from typing import Any

import httpx

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SERVICE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

REST = f"{SUPABASE_URL}/rest/v1"

TIMEOUT = 5.0


def enabled() -> bool:
    return bool(SUPABASE_URL and SERVICE_KEY)


def _headers() -> dict[str, str]:
    return {
        "apikey": SERVICE_KEY,
        "Authorization": f"Bearer {SERVICE_KEY}",
        "Content-Type": "application/json",
    }


def _get(table: str, user_id: str, **params: str) -> list[dict[str, Any]]:
    """Rows of `table` belonging to `user_id`, and to nobody else.

    The only place a query is built. `user_id` comes from a verified JWT, so it
    is a uuid and not something a caller can shape into another filter.
    """
    response = httpx.get(
        f"{REST}/{table}",
        headers=_headers(),
        params={"user_id": f"eq.{user_id}", **params},
        timeout=TIMEOUT,
    )
    response.raise_for_status()
    return response.json()


def system_prompt(user_id: str) -> str:
    rows = _get("settings", user_id, select="system_prompt", limit="1")
    return rows[0]["system_prompt"].strip() if rows else ""


def memories(user_id: str, limit: int = 100) -> list[str]:
    rows = _get(
        "memories", user_id, select="fact", order="created_at.desc", limit=str(limit)
    )
    return [row["fact"] for row in rows]


def skills(user_id: str, limit: int = 50) -> list[dict[str, Any]]:
    return _get(
        "skills",
        user_id,
        select="id,name,description,instructions",
        order="name",
        limit=str(limit),
    )


def events(
    user_id: str,
    since: str | None = None,
    until: str | None = None,
    contains: str | None = None,
    limit: int = 40,
) -> list[dict[str, Any]]:
    """The user's own history, narrowed by time and by text.

    Both narrowings are the point of this table rather than the vector index:
    "last week" is a range the embedding of a question cannot express, and the
    summaries are short enough that substring matching beats ranking them.
    """
    params: dict[str, str] = {
        "select": "kind,summary,ref,occurred_at",
        "order": "occurred_at.desc",
        "limit": str(limit),
    }
    # `until` is a day, not an instant. Compared with `lte` it would mean that
    # day's midnight and so exclude the whole of the day the user asked for,
    # which is how "what did I do today" found nothing. The bound is the start
    # of the next day, exclusive.
    bounds = []
    if since:
        bounds.append(f"occurred_at.gte.{since}")
    if until:
        bounds.append(f"occurred_at.lt.{_day_after(until)}")

    if len(bounds) == 1:
        params["occurred_at"] = bounds[0].removeprefix("occurred_at.")
    elif bounds:
        # PostgREST reads repeated filters on one column as AND, but httpx
        # params cannot hold a key twice, so the pair goes through `and=`.
        params["and"] = f"({','.join(bounds)})"

    if contains:
        params["summary"] = f"ilike.*{contains}*"
    return _get("events", user_id, **params)


def _day_after(day: str) -> str:
    return (date.fromisoformat(day) + timedelta(days=1)).isoformat()


def add_memories(user_id: str, facts: list[str]) -> int:
    """Store facts the extractor proposed, ignoring ones already known.

    The unique index on (user_id, fact) is what makes re-proposing free, so the
    extractor never has to be shown what it has already said.
    """
    if not facts:
        return 0
    # on_conflict names the unique constraint to resolve against. Without it
    # PostgREST does not treat this as an upsert at all and a fact the user
    # already has comes back as a 409, which would make re-proposing - the
    # thing the unique index exists to make free - an error every turn.
    response = httpx.post(
        f"{REST}/memories",
        headers={
            **_headers(),
            "Prefer": "return=representation,resolution=ignore-duplicates",
        },
        params={"on_conflict": "user_id,fact"},
        json=[{"user_id": user_id, "fact": fact} for fact in facts],
        timeout=TIMEOUT,
    )
    response.raise_for_status()
    return len(response.json())
