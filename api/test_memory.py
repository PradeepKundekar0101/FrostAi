"""The parts of memory that branch, with no model or database to talk to.

Building the system prompt is pure. The planner and the extractor are not, but
what matters about them is what they do with an answer they did not expect: a
skill nobody owns, a date that is not a date, prose where JSON was asked for.
All three would reach a billed call or a database filter, so they are the ones
worth holding in place.
"""

from datetime import date
from types import SimpleNamespace

import pytest

import db
import memory

SKILLS = [
    {"id": "1", "name": "Code review", "description": "Reviewing a diff.", "instructions": "Be blunt."},
    {"id": "2", "name": "Write SQL", "description": "Writing a query.", "instructions": "Ask for the schema."},
]


class FakeClient:
    """An Anthropic client that returns whatever text the test wants."""

    def __init__(self, text: str):
        self.text = text
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        self.kwargs = kwargs
        return SimpleNamespace(
            content=[SimpleNamespace(type="text", text=self.text)]
        )


# --- the system prompt ---------------------------------------------------


def test_bare_prompt_is_just_the_base():
    assert memory.build_system() == memory.BASE


def test_parts_appear_in_order():
    prompt = memory.build_system(
        "Answer in British English.",
        ["Works in Bangalore"],
        SKILLS[0],
    )
    assert prompt.index(memory.BASE) == 0
    assert prompt.index("British English") < prompt.index("Works in Bangalore")
    assert prompt.index("Works in Bangalore") < prompt.index("Be blunt")


def test_a_long_custom_prompt_is_capped():
    prompt = memory.build_system("x" * 10_000)
    assert prompt.count("x") == memory.MAX_SYSTEM_PROMPT


def test_whitespace_only_custom_prompt_is_left_out():
    assert memory.build_system("   \n ") == memory.BASE


# --- the planner ---------------------------------------------------------


def test_plan_reads_a_skill_and_a_range():
    client = FakeClient(
        '{"skill": "Write SQL", "since": "2026-12-01", "until": "2026-12-07", "find": "refund"}'
    )
    assert memory.plan(client, "the refunds query from last week", SKILLS) == {
        "skill": "Write SQL",
        "since": "2026-12-01",
        "until": "2026-12-07",
        "find": "refund",
    }


def test_plan_ignores_a_skill_the_user_does_not_own():
    # The name goes on to select the instructions that are put in front of the
    # model, so a hallucinated one has to come out as nothing.
    client = FakeClient('{"skill": "Delete everything", "since": null, "until": null, "find": null}')
    assert memory.plan(client, "hi", SKILLS)["skill"] is None


@pytest.mark.parametrize("value", ["last Tuesday", "2026-13-45", "", 7, None])
def test_plan_drops_anything_that_is_not_a_date(value):
    # These reach a PostgREST range filter, so only a real date may pass.
    client = FakeClient('{"skill": null, "since": %s, "until": null, "find": null}' % repr(value).replace("'", '"'))
    assert memory.plan(client, "when was that", SKILLS)["since"] is None


def test_plan_survives_prose_instead_of_json():
    client = FakeClient("I'm afraid I can't help with that.")
    assert memory.plan(client, "hi", SKILLS) == {
        "skill": None,
        "since": None,
        "until": None,
        "find": None,
    }


def test_plan_puts_todays_date_in_front_of_the_model():
    client = FakeClient("{}")
    memory.plan(client, "last week", SKILLS, today=date(2026, 12, 8))
    assert "2026-12-08" in client.kwargs["messages"][0]["content"]


def test_plan_runs_on_the_cheap_model():
    client = FakeClient("{}")
    memory.plan(client, "hello", SKILLS)
    assert client.kwargs["model"] == memory.PLANNER_MODEL


@pytest.mark.parametrize("call", [memory.plan, memory.extract])
def test_the_budget_covers_thinking(call):
    """Thinking is always on and is charged against max_tokens.

    A budget that only just covers it returns no text, which both of these
    read as "nothing found" rather than as a failure. That is how the planner
    silently stopped resolving "last week", so both dials are pinned here.
    """
    client = FakeClient("{}")
    call(client, "a question", SKILLS) if call is memory.plan else call(
        client, "a question", "an answer"
    )
    assert client.kwargs["output_config"] == {"effort": "low"}
    assert client.kwargs["max_tokens"] >= 1_000


# --- the extractor -------------------------------------------------------


def test_extract_returns_the_facts():
    client = FakeClient('{"facts": ["Prefers TypeScript", "Works in Bangalore"]}')
    assert memory.extract(client, "I use TypeScript", "Noted.") == [
        "Prefers TypeScript",
        "Works in Bangalore",
    ]


def test_extract_caps_how_many_it_keeps():
    client = FakeClient('{"facts": [%s]}' % ", ".join(f'"fact {n}"' for n in range(20)))
    assert len(memory.extract(client, "...", "...")) == memory.MAX_FACTS


def test_extract_drops_blanks_and_non_strings():
    client = FakeClient('{"facts": ["Likes tea", "  ", null, 3]}')
    assert memory.extract(client, "...", "...") == ["Likes tea"]


@pytest.mark.parametrize("text", ["not json", '{"facts": "a string"}', "{}"])
def test_extract_returns_nothing_from_a_bad_answer(text):
    assert memory.extract(FakeClient(text), "...", "...") == []


# --- the history query ---------------------------------------------------


def test_events_scopes_every_query_to_one_user(monkeypatch):
    seen = {}

    def fake_get(url, **kwargs):
        seen.update(kwargs["params"])
        return SimpleNamespace(raise_for_status=lambda: None, json=lambda: [])

    monkeypatch.setattr(db.httpx, "get", fake_get)

    db.events("user-a", since="2026-12-01", until="2026-12-07", contains="refund")
    assert seen["user_id"] == "eq.user-a"
    # Both ends of the range on one column, which PostgREST only takes as `and`.
    # The upper bound is the start of the next day: `lte.2026-12-07` would mean
    # that day's midnight and drop everything that happened during it.
    assert seen["and"] == "(occurred_at.gte.2026-12-01,occurred_at.lt.2026-12-08)"
    assert seen["summary"] == "ilike.*refund*"
    assert "occurred_at" not in seen


def test_one_day_is_a_range_that_holds_that_day(monkeypatch):
    seen = {}
    monkeypatch.setattr(
        db.httpx,
        "get",
        lambda url, **kwargs: (
            seen.update(kwargs["params"]),
            SimpleNamespace(raise_for_status=lambda: None, json=lambda: []),
        )[1],
    )

    db.events("user-a", since="2026-12-08", until="2026-12-08")
    assert seen["and"] == "(occurred_at.gte.2026-12-08,occurred_at.lt.2026-12-09)"


def test_an_upper_bound_on_its_own_is_also_exclusive(monkeypatch):
    seen = {}
    monkeypatch.setattr(
        db.httpx,
        "get",
        lambda url, **kwargs: (
            seen.update(kwargs["params"]),
            SimpleNamespace(raise_for_status=lambda: None, json=lambda: []),
        )[1],
    )

    db.events("user-a", until="2026-12-08")
    assert seen["occurred_at"] == "lt.2026-12-09"
    assert "and" not in seen


def test_storing_a_fact_resolves_against_the_right_constraint(monkeypatch):
    seen = {}

    def fake_post(url, **kwargs):
        seen.update(kwargs)
        return SimpleNamespace(raise_for_status=lambda: None, json=lambda: [{}])

    monkeypatch.setattr(db.httpx, "post", fake_post)

    db.add_memories("user-a", ["Likes tea"])
    # Without this the unique index on (user_id, fact) is not what PostgREST
    # resolves against, and re-proposing a known fact is a 409 every turn.
    assert seen["params"] == {"on_conflict": "user_id,fact"}
    assert "ignore-duplicates" in seen["headers"]["Prefer"]


def test_storing_nothing_makes_no_request(monkeypatch):
    monkeypatch.setattr(
        db.httpx, "post", lambda *a, **k: pytest.fail("should not be called")
    )
    assert db.add_memories("user-a", []) == 0


def test_events_with_only_a_lower_bound_uses_the_plain_filter(monkeypatch):
    seen = {}

    def fake_get(url, **kwargs):
        seen.update(kwargs["params"])
        return SimpleNamespace(raise_for_status=lambda: None, json=lambda: [])

    monkeypatch.setattr(db.httpx, "get", fake_get)

    db.events("user-a", since="2026-12-01")
    assert seen["occurred_at"] == "gte.2026-12-01"
    assert "and" not in seen
