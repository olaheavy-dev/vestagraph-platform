import threading
from typing import Any

import psycopg
import pytest
from edition_support import SOURCE, record
from vestagraph_pipeline.checks import run_checks
from vestagraph_pipeline.editions import (
    EditionError,
    EditionLoadError,
    EditionNotPassed,
    EditionStateError,
    load_candidate,
    restore_edition,
    rollback,
    source_lock,
    switch_live,
)
from vestagraph_pipeline.register import FieldSpec

Conn = psycopg.Connection[Any]


def _load(conn: Conn, rows: list[tuple[Any, ...]] | None = None, cols: Any = ("code",)) -> int:
    return load_candidate(
        conn, SOURCE, [("a",)] if rows is None else rows, cols, "a" * 64, None, "run-1"
    )


def _passed(conn: Conn, rows: list[tuple[Any, ...]] | None = None, cols: Any = ("code",)) -> int:
    edition = _load(conn, rows, cols)
    fields = tuple(FieldSpec(c, "string") for c in cols)
    assert all(r.passed for r in run_checks(conn, SOURCE, edition, record(fields)))
    return edition


def _live(conn: Conn, big: bool = False) -> int:
    edition = _passed(conn)
    switch_live(conn, SOURCE, edition, big_source=big)
    return edition


def _statuses(conn: Conn) -> dict[int, str]:
    rows = conn.execute(
        "SELECT edition, status FROM area.editions WHERE source = %s", (SOURCE,)
    ).fetchall()
    return {int(e): str(s) for e, s in rows}


def _tables(conn: Conn) -> set[int]:
    rows = conn.execute(
        "SELECT table_name FROM information_schema.tables "
        "WHERE table_schema = 'area' AND table_name ~ '^test_source_e[0-9]+$'"
    ).fetchall()
    return {int(str(r[0]).rsplit("_e", 1)[1]) for r in rows}


def _view_edition(conn: Conn) -> int | None:
    row = conn.execute("SELECT DISTINCT edition FROM area.test_source_current").fetchone()
    return None if row is None else int(row[0])


def test_switch_live_passed_edition_view_exposes_edition_number(conn: Conn) -> None:
    first = _live(conn)
    assert _view_edition(conn) == first
    second = _live(conn)
    assert _view_edition(conn) == second
    assert _statuses(conn) == {first: "retired", second: "live"}
    assert conn.execute("SELECT code FROM area.test_source_current").fetchall() == [("a",)]


def test_switch_live_failed_edition_refused_live_unchanged(conn: Conn) -> None:
    live = _live(conn)
    bad = _load(conn, [])
    run_checks(conn, SOURCE, bad, record())
    with pytest.raises(EditionNotPassed):
        switch_live(conn, SOURCE, bad, big_source=False)
    assert _statuses(conn)[live] == "live"
    assert _view_edition(conn) == live


def test_switch_live_unchecked_candidate_refused(conn: Conn) -> None:
    edition = _load(conn)
    with pytest.raises(EditionNotPassed):
        switch_live(conn, SOURCE, edition, big_source=False)


def test_switch_live_column_change_view_recreated(conn: Conn) -> None:
    _live(conn)
    changed = _passed(conn, [("a", "x")], ("code", "extra"))
    switch_live(conn, SOURCE, changed, big_source=False)
    assert conn.execute("SELECT code, extra, edition FROM area.test_source_current").fetchall() == [
        ("a", "x", changed)
    ]


def test_switch_live_retired_edition_refused(conn: Conn) -> None:
    first = _live(conn)
    _live(conn)
    with pytest.raises(EditionStateError):
        switch_live(conn, SOURCE, first, big_source=False)


def test_switch_live_unknown_edition_refused(conn: Conn) -> None:
    with pytest.raises(EditionStateError):
        switch_live(conn, SOURCE, 99, big_source=False)


def test_rollback_replaced_edition_marked_rejected(conn: Conn) -> None:
    first = _live(conn)
    second = _live(conn)
    rollback(conn, SOURCE, first, big_source=False)
    assert _statuses(conn) == {first: "live", second: "rejected"}
    assert _view_edition(conn) == first


def test_rollback_to_failed_edition_refused(conn: Conn) -> None:
    live = _live(conn)
    bad = _load(conn, [])
    run_checks(conn, SOURCE, bad, record())
    with pytest.raises(EditionNotPassed):
        rollback(conn, SOURCE, bad, big_source=False)
    assert _view_edition(conn) == live


def test_rollback_candidate_edition_refused(conn: Conn) -> None:
    _live(conn)
    candidate = _passed(conn)
    with pytest.raises(EditionStateError):
        rollback(conn, SOURCE, candidate, big_source=False)


def test_rollback_pruned_edition_refused(conn: Conn) -> None:
    first = _live(conn)
    for _ in range(3):
        _live(conn)
    assert first not in _tables(conn)
    with pytest.raises(EditionStateError, match="pruned"):
        rollback(conn, SOURCE, first, big_source=False)


def test_restore_edition_rejected_passed_edition_live_again(conn: Conn) -> None:
    first = _live(conn)
    second = _live(conn)
    rollback(conn, SOURCE, first, big_source=False)
    restore_edition(conn, SOURCE, second, big_source=False)
    # The edition it replaces goes back to retired, so it can be rolled back to again.
    assert _statuses(conn) == {first: "retired", second: "live"}
    rollback(conn, SOURCE, first, big_source=False)
    assert _view_edition(conn) == first


def test_restore_edition_failed_edition_refused(conn: Conn) -> None:
    _live(conn)
    bad = _load(conn, [])
    run_checks(conn, SOURCE, bad, record())
    with pytest.raises(EditionNotPassed):
        restore_edition(conn, SOURCE, bad, big_source=False)


def test_restore_edition_retired_edition_refused(conn: Conn) -> None:
    first = _live(conn)
    _live(conn)
    with pytest.raises(EditionStateError):
        restore_edition(conn, SOURCE, first, big_source=False)


def test_prune_four_passed_editions_three_kept(conn: Conn) -> None:
    editions = [_live(conn) for _ in range(4)]
    assert _tables(conn) == set(editions[1:])
    assert _statuses(conn)[editions[0]] == "retired"  # the row stays, the table is gone


def test_prune_big_source_three_passed_two_kept(conn: Conn) -> None:
    editions = [_live(conn, big=True) for _ in range(3)]
    assert _tables(conn) == set(editions[1:])


def test_prune_after_rollback_live_edition_table_kept(conn: Conn) -> None:
    editions = [_live(conn) for _ in range(4)]  # tables 2, 3, 4 remain
    rollback(conn, SOURCE, editions[1], big_source=False)
    assert _tables(conn) == set(editions[1:])
    assert _view_edition(conn) == editions[1]
    assert conn.execute("SELECT count(*) FROM area.test_source_current").fetchone() == (1,)


def test_prune_leaves_candidates_alone(conn: Conn) -> None:
    candidate = _passed(conn)
    live = [_live(conn) for _ in range(4)]
    assert _tables(conn) == {candidate, *live[1:]}
    assert _statuses(conn)[candidate] == "candidate"


def test_load_candidate_failure_midway_nothing_left_behind(conn: Conn) -> None:
    class BoomError(Exception):
        pass

    def rows() -> Any:
        yield ("a",)
        raise BoomError

    with pytest.raises(BoomError):
        load_candidate(conn, SOURCE, rows(), ("code",), "a" * 64, None, None)
    assert _tables(conn) == set()
    assert _statuses(conn) == {}
    # The number is free for the next run.
    assert _load(conn) == 1


def test_load_candidate_bad_value_error_has_no_value(conn: Conn) -> None:
    with pytest.raises(EditionLoadError) as raised:
        load_candidate(
            conn,
            SOURCE,
            [("NB1 4XY",)],
            ("n",),
            "a" * 64,
            None,
            None,
            column_types={"n": "integer"},
        )
    assert "NB1" not in str(raised.value)
    assert "22P02" in str(raised.value)
    assert raised.value.sqlstate == "22P02"
    assert raised.value.__cause__ is None
    assert raised.value.__context__ is None
    assert _tables(conn) == set()


def test_load_candidate_edition_column_refused(conn: Conn) -> None:
    with pytest.raises(ValueError, match="edition"):
        load_candidate(conn, SOURCE, [(1,)], ("edition",), "a" * 64, None, None)


def test_load_candidate_unsupported_type_refused(conn: Conn) -> None:
    with pytest.raises(ValueError, match="type"):
        load_candidate(
            conn,
            SOURCE,
            [("a",)],
            ("code",),
            "a" * 64,
            None,
            None,
            column_types={"code": "text); DROP TABLE x; --"},
        )


def test_load_candidate_records_row_count_and_run_ref(conn: Conn) -> None:
    edition = _load(conn, [("a",), ("b",), ("c",)])
    row = conn.execute(
        "SELECT row_count, run_ref, raw_sha256, status FROM area.editions WHERE edition = %s",
        (edition,),
    ).fetchone()
    assert row == (3, "run-1", "a" * 64, "candidate")


def test_source_lock_non_autocommit_connection_refused(psycopg_url: str) -> None:
    with (
        psycopg.connect(psycopg_url) as plain,
        pytest.raises(ValueError, match="autocommit"),
        source_lock(plain, SOURCE),
    ):
        pass


def test_source_lock_second_holder_waits(psycopg_url: str) -> None:
    order: list[str] = []
    with (
        psycopg.connect(psycopg_url, autocommit=True) as one,
        psycopg.connect(psycopg_url, autocommit=True) as two,
    ):
        started = threading.Event()

        def second() -> None:
            started.set()
            with source_lock(two, SOURCE):
                order.append("second")

        with source_lock(one, SOURCE):
            thread = threading.Thread(target=second)
            thread.start()
            started.wait()
            thread.join(timeout=1)
            assert thread.is_alive()  # still waiting
            order.append("first")
        thread.join(timeout=10)
    assert order == ["first", "second"]


def test_source_lock_other_source_not_blocked(psycopg_url: str) -> None:
    with (
        psycopg.connect(psycopg_url, autocommit=True) as one,
        psycopg.connect(psycopg_url, autocommit=True) as two,
        source_lock(one, SOURCE),
        source_lock(two, "other-source"),
    ):
        pass


def test_source_lock_released_after_error(psycopg_url: str) -> None:
    with (
        psycopg.connect(psycopg_url, autocommit=True) as one,
        psycopg.connect(psycopg_url, autocommit=True) as two,
    ):
        with pytest.raises(RuntimeError), source_lock(one, SOURCE):
            raise RuntimeError
        with source_lock(two, SOURCE):
            pass


def test_load_candidate_concurrent_runs_numbers_distinct(psycopg_url: str) -> None:
    with psycopg.connect(psycopg_url, autocommit=True) as setup:
        _live(setup)
    numbers: list[int] = []
    errors: list[BaseException] = []
    missing: list[bool] = []
    done = threading.Event()

    def loader() -> None:
        try:
            with psycopg.connect(psycopg_url, autocommit=True) as c:
                for _ in range(3):
                    edition = _load(c, [("a",), ("b",)])
                    numbers.append(edition)
                    run_checks(c, SOURCE, edition, record(empty_ok=True, limit=1))
                    switch_live(c, SOURCE, edition, big_source=False)
        except BaseException as error:  # surfaced by the assertion below
            errors.append(error)

    def reader() -> None:
        with psycopg.connect(psycopg_url, autocommit=True) as c:
            while not done.is_set():
                try:
                    c.execute("SELECT count(*) FROM area.test_source_current").fetchone()
                except psycopg.errors.UndefinedTable:
                    missing.append(True)

    watcher = threading.Thread(target=reader)
    watcher.start()
    threads = [threading.Thread(target=loader) for _ in range(2)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=120)
    done.set()
    watcher.join(timeout=10)
    assert errors == []
    assert sorted(numbers) == [2, 3, 4, 5, 6, 7]  # all distinct, none reused (1 was the setup)
    assert missing == []  # the view was never missing
    assert issubclass(EditionNotPassed, EditionError)


def test_switch_live_candidate_older_than_live_refused(conn: Conn) -> None:
    older = _passed(conn)
    newer = _passed(conn)
    switch_live(conn, SOURCE, newer, big_source=False)
    with pytest.raises(EditionStateError):
        switch_live(conn, SOURCE, older, big_source=False)
    assert _view_edition(conn) == newer


def _indexes(conn: Conn, edition: int) -> dict[str, str]:
    rows = conn.execute(
        "SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'area' AND tablename = %s",
        (f"test_source_e{edition}",),
    ).fetchall()
    return {str(n): str(d) for n, d in rows}


def test_load_candidate_creates_unique_and_plain_indexes(conn: Conn) -> None:
    edition = load_candidate(
        conn,
        SOURCE,
        [("a", "x"), ("b", "x")],
        ("code", "kind"),
        "a" * 64,
        None,
        None,
        unique_columns=("code",),
        index_columns=("kind",),
    )
    definitions = list(_indexes(conn, edition).values())
    assert any("CREATE UNIQUE INDEX" in d and "(code)" in d for d in definitions)
    assert any("CREATE INDEX" in d and "UNIQUE" not in d and "(kind)" in d for d in definitions)
    assert all(len(name) <= 63 for name in _indexes(conn, edition))


def test_load_candidate_repeated_unique_value_fails_and_leaves_nothing(conn: Conn) -> None:
    with pytest.raises(EditionLoadError) as raised:
        load_candidate(
            conn,
            SOURCE,
            [("a",), ("a",)],
            ("code",),
            "a" * 64,
            None,
            None,
            unique_columns=("code",),
        )
    assert raised.value.sqlstate == "23505"
    assert _tables(conn) == set()
    assert _statuses(conn) == {}


def test_load_candidate_index_on_unknown_column_is_refused(conn: Conn) -> None:
    with pytest.raises(ValueError, match="unknown column"):
        load_candidate(
            conn, SOURCE, [("a",)], ("code",), "a" * 64, None, None, unique_columns=("nope",)
        )
    with pytest.raises(ValueError, match="unknown column"):
        load_candidate(
            conn, SOURCE, [("a",)], ("code",), "a" * 64, None, None, index_columns=("nope",)
        )
    assert _tables(conn) == set()
