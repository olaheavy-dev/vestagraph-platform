"""run_checks. Row-change figures are worked by hand (rule 2, the one exception for tests).

Previous live edition: 1,000 rows, limit 20%, so the most the count may move is 200 rows.
  790  -> 210 fewer = 21.0% -> fail
  800  -> 200 fewer = 20.0% exactly -> pass (the limit is "more than 20%")
  801  -> 199 fewer = 19.9% -> pass
  1210 -> 210 more  = 21.0% -> fail
"""

from typing import Any

import psycopg
import pytest
from edition_support import SOURCE, record
from psycopg import sql
from vestagraph_pipeline.checks import run_checks
from vestagraph_pipeline.editions import EditionStateError, load_candidate, switch_live
from vestagraph_pipeline.identifiers import qualified_table
from vestagraph_pipeline.register import FieldSpec


def _load(conn: psycopg.Connection[Any], rows: list[tuple[Any, ...]], cols: Any = ("code",)) -> int:
    return load_candidate(conn, SOURCE, rows, cols, "a" * 64, None, None)


def _status(conn: psycopg.Connection[Any], edition: int) -> str:
    row = conn.execute(
        "SELECT status FROM area.editions WHERE source = %s AND edition = %s", (SOURCE, edition)
    ).fetchone()
    assert row is not None
    return str(row[0])


def _table_exists(conn: psycopg.Connection[Any], edition: int) -> bool:
    return conn.execute(f"SELECT to_regclass('area.test_source_e{edition}')").fetchone() != (None,)


def _passes(results: Any) -> bool:
    return all(r.passed for r in results)


def test_run_checks_good_table_passes_and_results_stored(conn: psycopg.Connection[Any]) -> None:
    edition = _load(conn, [("a",), ("b",)])
    results = run_checks(conn, SOURCE, edition, record())
    assert _passes(results)
    assert _status(conn, edition) == "candidate"
    stored = conn.execute("SELECT checks FROM area.editions").fetchone()
    assert stored is not None
    assert {c["name"] for c in stored[0]} >= {"not-empty", "code:present", "row-change"}


def test_run_checks_empty_table_fails_unless_empty_is_valid(
    conn: psycopg.Connection[Any],
) -> None:
    first = _load(conn, [])
    assert not _passes(run_checks(conn, SOURCE, first, record()))
    assert _status(conn, first) == "failed"
    assert not _table_exists(conn, first)  # dropped at once; the row stays
    second = _load(conn, [])
    assert _passes(run_checks(conn, SOURCE, second, record(empty_ok=True)))
    assert _status(conn, second) == "candidate"


def test_run_checks_missing_value_stays_null(conn: psycopg.Connection[Any]) -> None:
    edition = _load(conn, [("a", None), ("b", "x")], ("code", "note"))
    stored = conn.execute(
        sql.SQL("SELECT note FROM {} WHERE code = 'a'").format(qualified_table(SOURCE, edition))
    ).fetchone()
    assert stored == (None,)  # not zero, not an empty string
    # A missing value fails "required" but passes a pattern (nothing to match).
    fields = (
        FieldSpec("code", "string"),
        FieldSpec("note", "string", pattern="[a-z]"),
    )
    assert _passes(run_checks(conn, SOURCE, edition, record(fields)))
    again = _load(conn, [("a", None)], ("code", "note"))
    required = (FieldSpec("code", "string"), FieldSpec("note", "string", required=True))
    results = run_checks(conn, SOURCE, again, record(required))
    assert [r.name for r in results if not r.passed] == ["note:required"]


def test_run_checks_pattern_partial_match_fails(conn: psycopg.Connection[Any]) -> None:
    fields = (FieldSpec("code", "string", pattern="[A-Z]{2}[0-9]"),)
    good = _load(conn, [("AB1",)])
    assert _passes(run_checks(conn, SOURCE, good, record(fields)))
    bad = _load(conn, [("xxAB1yy",)])
    results = run_checks(conn, SOURCE, bad, record(fields))
    assert [r.name for r in results if not r.passed] == ["code:pattern"]


def test_run_checks_enum_minimum_maximum_violations_counted(
    conn: psycopg.Connection[Any],
) -> None:
    fields = (
        FieldSpec("level", "string", enum=("low", "high")),
        FieldSpec("score", "integer", minimum=1, maximum=5),
    )
    rows = [("low", 1), ("high", 5), ("mid", 0), ("low", 6)]
    edition = load_candidate(
        conn,
        SOURCE,
        rows,
        ("level", "score"),
        "a" * 64,
        None,
        None,
        column_types={"score": "integer"},
    )
    results = run_checks(conn, SOURCE, edition, record(fields))
    failed = {r.name: r.detail for r in results if not r.passed}
    assert failed == {
        "level:enum": "1 not in the list",
        "score:minimum": "1 below the minimum",
        "score:maximum": "1 above the maximum",
    }


def test_run_checks_numeric_enum_different_decimal_scale_passes(
    conn: psycopg.Connection[Any],
) -> None:
    # Codex P1 on #534: a numeric column prints 1.00 as "1.00", so a text comparison with enum 1
    # wrongly failed a valid edition. Worked by hand: 1.00 = 1 and 2.50 = 2.5 are in [1, 2.5];
    # 1 = 1 is in it too; 3.0 is not, so exactly 1 row is out of the list.
    fields = (FieldSpec("band", "number", enum=(1, 2.5)),)
    rows = [("1.00",), ("2.50",), ("1",), ("3.0",)]
    edition = load_candidate(
        conn,
        SOURCE,
        rows,
        ("band",),
        "b" * 64,
        None,
        None,
        column_types={"band": "numeric"},
    )
    results = run_checks(conn, SOURCE, edition, record(fields))
    failed = {r.name: r.detail for r in results if not r.passed}
    assert failed == {"band:enum": "1 not in the list"}


def test_run_checks_missing_column_fails_naming_it(conn: psycopg.Connection[Any]) -> None:
    fields = (FieldSpec("code", "string"), FieldSpec("renamed", "string"))
    edition = _load(conn, [("a",)])
    results = run_checks(conn, SOURCE, edition, record(fields))
    assert [r.name for r in results if not r.passed] == ["renamed:present"]


def test_run_checks_no_table_schema_fails(conn: psycopg.Connection[Any]) -> None:
    edition = _load(conn, [("a",)])
    results = run_checks(conn, SOURCE, edition, record(None))
    assert [r.name for r in results if not r.passed] == ["table-schema"]


def test_run_checks_unreadable_value_fails_without_the_value(
    conn: psycopg.Connection[Any],
) -> None:
    # A text column that holds "NB1 4XY" cannot be compared as a number.
    fields = (FieldSpec("code", "string", minimum=1),)
    edition = _load(conn, [("NB1 4XY",)])
    results = run_checks(conn, SOURCE, edition, record(fields))
    failed = [r for r in results if not r.passed]
    assert failed
    assert all("NB1" not in r.detail for r in results)


def test_run_checks_not_a_candidate_refused(conn: psycopg.Connection[Any]) -> None:
    edition = _load(conn, [("a",)])
    run_checks(conn, SOURCE, edition, record())
    switch_live(conn, SOURCE, edition, big_source=False)
    with pytest.raises(EditionStateError):
        run_checks(conn, SOURCE, edition, record())


@pytest.mark.parametrize(
    ("new_rows", "passes"),
    [(790, False), (800, True), (801, True), (1210, False), (1200, True), (1000, True)],
)
def test_run_checks_row_change_boundary(
    conn: psycopg.Connection[Any], new_rows: int, passes: bool
) -> None:
    first = _load(conn, [(str(i),) for i in range(1000)])
    assert _passes(run_checks(conn, SOURCE, first, record()))
    switch_live(conn, SOURCE, first, big_source=False)
    second = _load(conn, [(str(i),) for i in range(new_rows)])
    results = run_checks(conn, SOURCE, second, record())
    assert _passes(results) is passes
    assert _status(conn, second) == ("candidate" if passes else "failed")


def test_run_checks_null_row_change_limit_skips_the_check(conn: psycopg.Connection[Any]) -> None:
    """DA-46: a source with no row-change limit passes however far the count moves (here 1,000
    rows to 5, a fall of 99.5%, which a 20% limit would fail) and says why."""
    first = _load(conn, [(str(i),) for i in range(1000)])
    assert _passes(run_checks(conn, SOURCE, first, record(limit=None)))
    switch_live(conn, SOURCE, first, big_source=False)
    second = _load(conn, [(str(i),) for i in range(5)])
    results = run_checks(conn, SOURCE, second, record(limit=None))
    assert _passes(results)
    change = next(r for r in results if r.name == "row-change")
    assert change.passed
    assert "not checked" in change.detail


def test_run_checks_first_edition_no_live_row_change_passes(
    conn: psycopg.Connection[Any],
) -> None:
    edition = _load(conn, [("a",)])
    results = run_checks(conn, SOURCE, edition, record())
    assert next(r for r in results if r.name == "row-change").passed
