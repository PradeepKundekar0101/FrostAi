"""Memory, in the three kinds, and the one cheap call that routes a question.

Semantic memory is a short list of facts about the user. It is small by design
and goes into the system prompt whole: a dozen sentences are not worth a
retrieval step, and the user can read exactly what the model was told.

Procedural memory is skills - named instructions the model follows when the
task calls for them. The user can name one with `/`, or `plan` picks one.

Episodic memory is the `events` table: what the user did and when. Questions
about it ("the files I uploaded last week about refunds") need a date range and
a word, neither of which the document index can answer, so `plan` extracts both
and `db.events` does the rest.

All three are best-effort. Anything here failing costs a less well-informed
answer, not the answer; `main.py` wraps the calls accordingly.
"""

import json
from datetime import date
from typing import Any

BASE = (
    "You are frostai, a helpful assistant in a chat app. "
    "Answer directly and keep it as short as the question allows. "
    "Use Markdown for code and lists."
)

# The model picking a skill and a date range is doing classification, not
# writing, so it runs on the cheapest model whatever the conversation is on.
PLANNER_MODEL = "claude-haiku-5-5"

# Thinking is always on for this model and is charged against max_tokens, so
# the budget has to cover it as well as the answer. Working out a date range
# takes a few hundred thinking tokens even on the low setting, and a budget
# that only just covers them returns no text at all - which reads downstream
# as "nothing to route", a silent wrong answer rather than an error. Both
# numbers below are several times what has been observed, because the failure
# is invisible and the model is the cheap one.
PLANNER_EFFORT = {"effort": "low"}
PLAN_TOKENS = 1_500
EXTRACT_TOKENS = 2_000

# What the user may add to BASE. Long enough for a real set of standing
# instructions, short enough that it cannot crowd out the conversation.
MAX_SYSTEM_PROMPT = 4_000

MAX_FACTS = 5
MAX_FACT_CHARS = 200


def build_system(
    custom: str = "",
    facts: list[str] | None = None,
    skill: dict[str, Any] | None = None,
) -> str:
    """BASE, then the user's standing instructions, then memory, then the skill.

    Order matters in one direction only: the user's own instructions come
    before anything derived from them, and the skill comes last because it is
    about the task in hand rather than about the user.
    """
    parts = [BASE]

    if custom.strip():
        parts.append(
            "The user has set these standing instructions. Follow them unless "
            "they conflict with the above:\n" + custom.strip()[:MAX_SYSTEM_PROMPT]
        )

    if facts:
        parts.append(
            "What you know about this user, from earlier conversations. Use it "
            "when it helps and never recite it back:\n"
            + "\n".join(f"- {fact}" for fact in facts)
        )

    if skill:
        parts.append(
            f"The user's skill \"{skill['name']}\" applies to this task. "
            "Follow it:\n" + skill["instructions"]
        )

    return "\n\n".join(parts)


def events_block(rows: list[dict[str, Any]]) -> dict[str, str]:
    """The user's own history, as a content block to put before the question."""
    lines = [
        f"- {row['occurred_at'][:10]} · {row['kind']} · {row['summary']}"
        for row in rows
    ]
    return {
        "type": "text",
        "text": (
            "From this user's own history, matching what they just asked about:\n"
            + "\n".join(lines)
            + "\n\nAnswer from these. If none of them fit, say so."
        ),
    }


PLAN_PROMPT = """Today is {today}.

Route one message in a chat app. Answer with JSON only, no prose:

{{"skill": <name or null>, "since": <YYYY-MM-DD or null>, "until": <YYYY-MM-DD or null>, "find": <word or null>}}

"skill": the one skill below whose description covers what is being asked. Null
unless it clearly applies.
"since"/"until": only if the message asks about a period of the user's own past
("last week", "in March", "yesterday"). Null otherwise.
"find": if the message asks about the user's own past activity, the single most
distinctive word to look for in it, in its shortest form ("refund", not
"refunded"). Null if the message is not about their past.

Skills:
{skills}

Message:
{message}"""


def plan(
    client: Any, message: str, skills: list[dict[str, Any]], today: date | None = None
) -> dict[str, Any]:
    """Which skill applies, and what slice of the user's history is being asked for.

    One call, because both answers come from reading the same sentence. Returns
    empty values rather than raising: a router that cannot decide should leave
    the chat exactly as it would have been.
    """
    empty: dict[str, Any] = {"skill": None, "since": None, "until": None, "find": None}

    listed = (
        "\n".join(f"- {s['name']}: {s['description']}" for s in skills) or "(none)"
    )
    prompt = PLAN_PROMPT.format(
        today=(today or date.today()).isoformat(),
        skills=listed,
        message=message[:2_000],
    )

    response = client.messages.create(
        model=PLANNER_MODEL,
        max_tokens=PLAN_TOKENS,
        output_config=PLANNER_EFFORT,
        messages=[{"role": "user", "content": prompt}],
    )
    text = "".join(block.text for block in response.content if block.type == "text")

    try:
        parsed = json.loads(text[text.index("{") : text.rindex("}") + 1])
    except (ValueError, json.JSONDecodeError):
        return empty

    names = {skill["name"] for skill in skills}
    return {
        "skill": parsed.get("skill") if parsed.get("skill") in names else None,
        "since": _as_date(parsed.get("since")),
        "until": _as_date(parsed.get("until")),
        "find": (parsed.get("find") or None) if isinstance(parsed.get("find"), str) else None,
    }


def _as_date(value: Any) -> str | None:
    """A date the planner produced, or None. Never passed on unvalidated.

    It goes into a PostgREST filter, so a model that answers "last Tuesday"
    instead of a date has to come out the other side as nothing at all.
    """
    if not isinstance(value, str):
        return None
    try:
        return date.fromisoformat(value.strip()).isoformat()
    except ValueError:
        return None


EXTRACT_PROMPT = """From this exchange, list durable facts about the user worth
remembering in later conversations: their preferences, their situation, how
they want things done.

Only what the user said about themselves. Not what the assistant said, not
anything about the task in hand, not anything true only today.

One short sentence per fact, in the third person ("Prefers TypeScript over
JavaScript"). At most {max_facts}. If there is nothing durable here, answer
with an empty array.

JSON only: {{"facts": ["..."]}}

User: {user}

Assistant: {assistant}"""


def extract(client: Any, user_message: str, assistant_message: str) -> list[str]:
    """Facts worth keeping from one exchange. Empty is the normal answer."""
    response = client.messages.create(
        model=PLANNER_MODEL,
        max_tokens=EXTRACT_TOKENS,
        output_config=PLANNER_EFFORT,
        messages=[
            {
                "role": "user",
                "content": EXTRACT_PROMPT.format(
                    max_facts=MAX_FACTS,
                    user=user_message[:4_000],
                    assistant=assistant_message[:4_000],
                ),
            }
        ],
    )
    text = "".join(block.text for block in response.content if block.type == "text")

    try:
        parsed = json.loads(text[text.index("{") : text.rindex("}") + 1])
    except (ValueError, json.JSONDecodeError):
        return []

    facts = parsed.get("facts")
    if not isinstance(facts, list):
        return []
    return [
        fact.strip()[:MAX_FACT_CHARS]
        for fact in facts[:MAX_FACTS]
        if isinstance(fact, str) and fact.strip()
    ]
