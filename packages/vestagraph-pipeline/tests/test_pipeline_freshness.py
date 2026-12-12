"""Freshness and the state file (plan Task 5, DA-40, area-check real-data design)."""

import json
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import psycopg
import pytest
from edition_support import SOURCE, record
from vestagraph_pipeline.checks import run_checks
from vestagraph_pipeline.editions import load_candidate, switch_live
from vestagraph_pipeline.freshness import (
    freshness,
    parse_allowed_age,
    source_states,
    write_state_file,
)

Conn = psycopg.Connection[Any]
CONFIRMED = datetime(2026, 10, 1, 0, 0, tzinfo=UTC)


def _live(conn: Conn, value: str = "a") -> None:
    edition = load_candidate(conn, SOURCE, [(value,)], ("code",), "a" * 64, None, None)
    assert all(r.passed for r in run_checks(conn, SOURCE, edition, record()))
    switch_live(conn, SOURCE, edition, big_source=False)


def _state(conn: Conn, confirmed: datetime | None, ok: bool | None, failure: str | None) -> None:
    conn.execute(
        "INSERT INTO area.source_state (source, last_confirmed_at, last_run_ok, last_failure) "
        "VALUES (%s, %s, %s, %s) ON CONFLICT (source) DO UPDATE SET "
        "last_confirmed_at = EXCLUDED.last_confirmed_at, last_run_ok = EXCLUDED.last_run_ok, "
        "last_failure = EXCLUDED.last_failure",
        (SOURCE, confirmed, ok, failure),
    )


REGISTER = {SOURCE: record()}


def test_freshness_open_source_not_listed(conn: Conn) -> None:
    _live(conn)
    _state(conn, CONFIRMED, True, None)
    register = {SOURCE: replace(record(), status="open")}
    assert freshness(conn, register, CONFIRMED) == {}


def test_freshness_never_live_not_listed(conn: Conn) -> None:
    _state(conn, None, False, "fetch-error")
    assert freshness(conn, REGISTER, CONFIRMED) == {}


def test_freshness_exactly_45_days_fresh(conn: Conn) -> None:
    # 1 Oct 00:00 UTC plus 45 days: October has 31 days, so 31 days reach 1 Nov and 14 more
    # reach 15 Nov 00:00 UTC. Exactly the allowed age is not older than it.
    _live(conn)
    _state(conn, CONFIRMED, True, None)
    now = datetime(2026, 11, 15, 0, 0, tzinfo=UTC)
    assert now - CONFIRMED == timedelta(days=45)
    assert freshness(conn, REGISTER, now) == {SOURCE: "fresh"}


def test_freshness_46_days_late(conn: Conn) -> None:
    _live(conn)
    _state(conn, CONFIRMED, True, None)
    now = datetime(2026, 11, 16, 0, 0, tzinfo=UTC)
    assert freshness(conn, REGISTER, now) == {SOURCE: "late"}


def test_freshness_one_second_past_45_days_late(conn: Conn) -> None:
    _live(conn)
    _state(conn, CONFIRMED, True, None)
    now = datetime(2026, 11, 15, 0, 0, 1, tzinfo=UTC)
    assert freshness(conn, REGISTER, now) == {SOURCE: "late"}


def test_freshness_failed_run_failing_until_next_success(conn: Conn) -> None:
    _live(conn)
    now = datetime(2026, 10, 2, tzinfo=UTC)
    _state(conn, CONFIRMED, False, "fetch-error")
    assert freshness(conn, REGISTER, now) == {SOURCE: "failing"}
    _state(conn, now, True, None)
    assert freshness(conn, REGISTER, now) == {SOURCE: "fresh"}


def test_freshness_failing_wins_over_late_but_lateness_still_reported(conn: Conn) -> None:
    _live(conn)
    _state(conn, CONFIRMED, False, "fetch-error")
    now = datetime(2026, 11, 16, 0, 0, tzinfo=UTC)
    assert freshness(conn, REGISTER, now) == {SOURCE: "failing"}
    states = source_states(conn, REGISTER, now)
    assert states[SOURCE].state == "failing"
    assert states[SOURCE].late is True


def test_freshness_live_without_confirmation_late_not_fresh(conn: Conn) -> None:
    _live(conn)
    assert freshness(conn, REGISTER, CONFIRMED) == {SOURCE: "late"}


def test_freshness_naive_now_refused(conn: Conn) -> None:
    with pytest.raises(ValueError, match="time zone"):
        freshness(conn, REGISTER, datetime(2026, 11, 15))  # noqa: DTZ001  # naive on purpose


def test_parse_allowed_age_days_and_weeks() -> None:
    assert parse_allowed_age("P45D") == timedelta(days=45)
    assert parse_allowed_age("P2W") == timedelta(days=14)
    assert parse_allowed_age("P1W3D") == timedelta(days=10)


@pytest.mark.parametrize("text", ["P1M", "P1Y", "PT5H", "45D", "P"])
def test_parse_allowed_age_unsupported_refused(text: str) -> None:
    with pytest.raises(ValueError, match="allowed age"):
        parse_allowed_age(text)


def test_source_states_carry_edition_and_dates(conn: Conn) -> None:
    _live(conn)
    _state(conn, CONFIRMED, True, None)
    entry = source_states(conn, REGISTER, CONFIRMED)[SOURCE]
    assert (entry.edition, entry.last_confirmed_at, entry.late) == (1, CONFIRMED, False)
    assert entry.publisher_date is None


def test_write_state_file_rows_absent(conn: Conn, tmp_path: Path) -> None:
    _live(conn, "secret-row-value")
    _state(conn, CONFIRMED, False, "tidy-error: leaky-reason")
    states = source_states(conn, REGISTER, datetime(2026, 10, 2, tzinfo=UTC))
    path = tmp_path / "data-state.json"
    write_state_file(path, states)
    text = path.read_text(encoding="utf-8")
    assert "secret-row-value" not in text
    assert "leaky-reason" not in text
    data = json.loads(text)
    assert data == {
        SOURCE: {
            "state": "failing",
            "late": False,
            "edition": 1,
            "publisherDate": None,
            "lastConfirmedAt": "2026-10-01T00:00:00+00:00",
        }
    }
    assert [p.name for p in tmp_path.iterdir()] == ["data-state.json"]


def test_write_state_file_replaces_whole_file(tmp_path: Path) -> None:
    path = tmp_path / "s.json"
    path.write_text("not json", encoding="utf-8")
    write_state_file(path, {})
    assert json.loads(path.read_text(encoding="utf-8")) == {}


def test_freshness_across_clock_change_counts_real_time(conn: Conn) -> None:
    # Worked example: confirmed 1 Oct 2026 00:00 in London (BST, UTC+1, so 30 Sep 23:00 UTC);
    # now 15 Nov 2026 00:00 in London (GMT, so 15 Nov 00:00 UTC). The clocks went back on
    # 25 Oct, so 45 days and 1 hour have really passed: late. Subtracting wall clocks would
    # give exactly 45 days and say fresh.
    london = ZoneInfo("Europe/London")
    conn.execute("SET TIME ZONE 'Europe/London'")  # psycopg returns times in this zone
    _live(conn)
    _state(conn, datetime(2026, 10, 1, tzinfo=london), True, None)
    now = datetime(2026, 11, 15, tzinfo=london)
    assert freshness(conn, REGISTER, now) == {SOURCE: "late"}


def test_freshness_unreadable_allowed_age_that_source_late_others_unaffected(conn: Conn) -> None:
    other = "other-source"
    _live(conn)
    _state(conn, CONFIRMED, True, None)
    conn.execute(
        "INSERT INTO area.editions (source, edition, fetched_at, row_count, raw_sha256, "
        "checks, status) VALUES (%s, 1, now(), 1, %s, '[]'::jsonb, 'live')",
        (other, "b" * 64),
    )
    register = {SOURCE: replace(record(), allowed_age="P1Y"), other: record(source=other)}
    conn.execute(
        "INSERT INTO area.source_state (source, last_confirmed_at, last_run_ok) "
        "VALUES (%s, %s, true)",
        (other, CONFIRMED),
    )
    states = source_states(conn, register, CONFIRMED + timedelta(days=1))
    assert states[SOURCE].state == "late"
    assert states[SOURCE].late is True
    assert states[other].state == "fresh"


def test_freshness_condition_unmet_source_not_listed(conn: Conn) -> None:
    _live(conn)
    _state(conn, CONFIRMED, True, None)
    register = {SOURCE: replace(record(), condition_unmet=True)}
    assert freshness(conn, register, CONFIRMED) == {}


def test_register_allowed_ages_all_readable() -> None:
    register = Path(__file__).parents[2] / "fixtures" / "reference" / "source-register.json"
    sources = json.loads(register.read_text(encoding="utf-8"))["sources"]
    assert sources
    for raw in sources:
        try:
            parse_allowed_age(raw["allowedAge"])
        except ValueError as error:
            raise AssertionError(f"source {raw['id']}: {error}") from error
