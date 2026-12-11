"""Running one source end to end (plan Task 5, decisions 0061 and 0062)."""

import hashlib
import re
import threading
from collections.abc import Iterator
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
import pytest
from edition_support import SOURCE, record
from vestagraph_pipeline.editions import rollback
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import SourceNotCleared
from vestagraph_pipeline.run import FetchError, TidyError, TidyResult, run_source

Conn = psycopg.Connection[Any]
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
LATER = datetime(2026, 12, 10, 12, 0, tzinfo=UTC)


class FakeAdapter:
    """Writes `content` as the raw file; one row per line."""

    def __init__(self, content: bytes | Exception, tidy_error: str | None = None) -> None:
        self.content = content
        self.tidy_error = tidy_error
        self.fetches = 0
        self.row_hook: Any = None

    def fetch(self, dest: Path) -> None:
        self.fetches += 1
        if isinstance(self.content, Exception):
            raise self.content
        dest.write_bytes(self.content)

    def tidy(self, raw: Path) -> TidyResult:
        if self.tidy_error is not None:
            raise TidyError(self.tidy_error)
        lines = raw.read_bytes().decode().splitlines()

        def rows() -> Iterator[tuple[str]]:
            if self.row_hook is not None:
                self.row_hook()
            for line in lines:
                yield (line,)

        return TidyResult(columns=("code",), rows=rows(), publisher_date=None)


def sha(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


@pytest.fixture
def store(tmp_path: Path) -> LocalRawStore:
    return LocalRawStore(tmp_path / "raw")


def _state(conn: Conn) -> tuple[Any, ...]:
    row = conn.execute(
        "SELECT last_confirmed_at, last_run_ok, last_failure FROM area.source_state "
        "WHERE source = %s",
        (SOURCE,),
    ).fetchone()
    assert row is not None
    return tuple(row)


def _editions(conn: Conn) -> dict[int, str]:
    rows = conn.execute(
        "SELECT edition, status FROM area.editions WHERE source = %s", (SOURCE,)
    ).fetchall()
    return {int(e): str(s) for e, s in rows}


def _tables(conn: Conn) -> set[str]:
    rows = conn.execute(
        "SELECT table_name FROM information_schema.tables "
        "WHERE table_schema = 'area' AND table_name ~ '^test_source_e[0-9]+$'"
    ).fetchall()
    return {str(r[0]) for r in rows}


def test_run_source_new_content_goes_live_and_state_confirmed(
    conn: Conn, store: LocalRawStore
) -> None:
    outcome = run_source(conn, store, record(), FakeAdapter(b"a\nb"), NOW)
    assert outcome == "live"
    assert _editions(conn) == {1: "live"}
    assert conn.execute("SELECT count(*) FROM area.test_source_current").fetchone() == (2,)
    assert _state(conn) == (NOW, True, None)
    assert store.has(SOURCE, sha(b"a\nb"))


def test_run_source_same_raw_twice_no_new_edition(conn: Conn, store: LocalRawStore) -> None:
    run_source(conn, store, record(), FakeAdapter(b"a\nb"), NOW)
    outcome = run_source(conn, store, record(), FakeAdapter(b"a\nb"), LATER)
    assert outcome == "unchanged"
    assert _editions(conn) == {1: "live"}
    assert _state(conn) == (LATER, True, None)


def test_run_source_unchanged_clears_earlier_failure(conn: Conn, store: LocalRawStore) -> None:
    run_source(conn, store, record(), FakeAdapter(b"a\nb"), NOW)
    run_source(conn, store, record(), FakeAdapter(FetchError("down")), NOW)
    assert _state(conn)[1:] == (False, "fetch-error")
    run_source(conn, store, record(), FakeAdapter(b"a\nb"), LATER)
    assert _state(conn) == (LATER, True, None)


def _with_rejected_edition(conn: Conn, store: LocalRawStore) -> bytes:
    """Edition 1 live, edition 2 rejected (it went live and was rolled back)."""
    # 10 rows, then 11: a 10% rise is inside the 20% limit, so both editions pass.
    good = b"\n".join(b"r%d" % i for i in range(10))
    run_source(conn, store, record(), FakeAdapter(good), NOW)
    bad = good + b"\nr10"
    run_source(conn, store, record(), FakeAdapter(bad), NOW)
    rollback(conn, SOURCE, 1, big_source=False)
    assert _editions(conn) == {1: "live", 2: "rejected"}
    return bad


def test_run_source_rejected_content_refetched_not_promoted(
    conn: Conn, store: LocalRawStore
) -> None:
    bad = _with_rejected_edition(conn, store)
    outcome = run_source(conn, store, record(), FakeAdapter(bad), LATER)
    assert outcome == "rejected-content"
    assert _editions(conn) == {1: "live", 2: "rejected"}
    assert _state(conn) == (NOW, False, f"rejected-content:{sha(bad)}")


def test_run_source_rejected_content_second_time_not_failing(
    conn: Conn, store: LocalRawStore
) -> None:
    bad = _with_rejected_edition(conn, store)
    run_source(conn, store, record(), FakeAdapter(bad), LATER)
    outcome = run_source(conn, store, record(), FakeAdapter(bad), LATER.replace(day=11))
    assert outcome == "rejected-content"
    # Last-confirmed and the failure text stay; only the run flag goes back to ok.
    assert _state(conn) == (NOW, True, f"rejected-content:{sha(bad)}")


def test_run_source_failed_between_rejected_runs_alerts_again(
    conn: Conn, store: LocalRawStore
) -> None:
    bad = _with_rejected_edition(conn, store)
    run_source(conn, store, record(), FakeAdapter(bad), LATER)
    run_source(conn, store, record(), FakeAdapter(bad), LATER)
    assert _state(conn)[1] is True
    assert run_source(conn, store, record(), FakeAdapter(FetchError("x")), LATER) == "failed"
    assert _state(conn) == (NOW, False, "fetch-error")
    run_source(conn, store, record(), FakeAdapter(bad), LATER)
    assert _state(conn) == (NOW, False, f"rejected-content:{sha(bad)}")


def test_run_source_big_source_live_raw_dropped(conn: Conn, store: LocalRawStore) -> None:
    big = record(big=True)
    run_source(conn, store, big, FakeAdapter(b"a"), NOW)
    assert not store.has(SOURCE, sha(b"a"))


def test_run_source_small_source_live_raw_kept(conn: Conn, store: LocalRawStore) -> None:
    run_source(conn, store, record(), FakeAdapter(b"a"), NOW)
    assert store.has(SOURCE, sha(b"a"))


def test_run_source_big_source_keeps_two_edition_tables(conn: Conn, store: LocalRawStore) -> None:
    big = record(big=True)
    for content in (b"a", b"b", b"c"):
        run_source(conn, store, big, FakeAdapter(content), NOW)
    assert _tables(conn) == {"test_source_e2", "test_source_e3"}


def test_run_source_tidy_error_live_and_last_confirmed_kept(
    conn: Conn, store: LocalRawStore
) -> None:
    run_source(conn, store, record(), FakeAdapter(b"a\nb"), NOW)
    outcome = run_source(conn, store, record(), FakeAdapter(b"c", tidy_error="bad header"), LATER)
    assert outcome == "failed"
    assert _editions(conn) == {1: "live"}
    assert _tables(conn) == {"test_source_e1"}
    assert conn.execute("SELECT count(*) FROM area.test_source_current").fetchone() == (2,)
    assert _state(conn) == (NOW, False, "tidy-error: bad header")


def test_run_source_tidy_error_while_streaming_nothing_left(
    conn: Conn, store: LocalRawStore
) -> None:
    adapter = FakeAdapter(b"a")

    def boom() -> None:
        raise TidyError("row 2 broken")

    adapter.row_hook = boom
    assert run_source(conn, store, record(), adapter, NOW) == "failed"
    assert _editions(conn) == {}
    assert _tables(conn) == set()


def test_run_source_database_refuses_rows_failed(conn: Conn, store: LocalRawStore) -> None:
    class WrongShape(FakeAdapter):
        def tidy(self, raw: Path) -> TidyResult:
            return TidyResult(columns=("code",), rows=iter([("a", "extra")]), publisher_date=None)

    assert run_source(conn, store, record(), WrongShape(b"a"), NOW) == "failed"
    assert _editions(conn) == {}
    assert _state(conn)[1] is False
    assert re.fullmatch(r"load-error:[0-9A-Z]{5}", _state(conn)[2])


def test_run_source_checks_fail_edition_failed_live_kept(conn: Conn, store: LocalRawStore) -> None:
    run_source(conn, store, record(), FakeAdapter(b"a\nb"), NOW)
    # An empty file fails the empty-table check.
    outcome = run_source(conn, store, record(), FakeAdapter(b""), LATER)
    assert outcome == "failed"
    assert _editions(conn) == {1: "live", 2: "failed"}
    assert _state(conn) == (NOW, False, "checks-failed")


def test_run_source_fetch_error_failed(conn: Conn, store: LocalRawStore) -> None:
    assert run_source(conn, store, record(), FakeAdapter(FetchError("secret-url")), NOW) == "failed"
    last_failure = _state(conn)[2]
    assert "secret-url" not in last_failure


def test_run_source_leftover_candidate_marked_failed_superseded(
    conn: Conn, store: LocalRawStore
) -> None:
    from vestagraph_pipeline.editions import load_candidate

    run_source(conn, store, record(), FakeAdapter(b"a"), NOW)
    stray = load_candidate(conn, SOURCE, [("z",)], ("code",), "f" * 64, None, "crashed-run")
    assert stray == 2
    run_source(conn, store, record(), FakeAdapter(b"b"), LATER)
    assert _editions(conn) == {1: "retired", 2: "failed", 3: "live"}
    assert _tables(conn) == {"test_source_e1", "test_source_e3"}
    checks = conn.execute(
        "SELECT checks FROM area.editions WHERE source = %s AND edition = 2", (SOURCE,)
    ).fetchone()
    assert checks is not None
    assert checks[0][0]["name"] == "superseded"
    assert checks[0][0]["passed"] is False


def test_run_source_not_cleared_raises_before_fetch(conn: Conn, store: LocalRawStore) -> None:
    adapter = FakeAdapter(b"a")
    with pytest.raises(SourceNotCleared):
        run_source(conn, store, replace(record(), status="open"), adapter, NOW)
    assert adapter.fetches == 0


def test_run_source_lock_held_while_rows_load(
    conn: Conn, store: LocalRawStore, psycopg_url: str
) -> None:
    seen: list[bool] = []
    adapter = FakeAdapter(b"a")

    def probe() -> None:
        with psycopg.connect(psycopg_url, autocommit=True) as other:
            row = other.execute(
                "SELECT pg_try_advisory_lock(hashtextextended(%s, 0))",
                (f"vestagraph-pipeline:{SOURCE}",),
            ).fetchone()
            assert row is not None
            seen.append(bool(row[0]))

    adapter.row_hook = probe
    run_source(conn, store, record(), adapter, NOW)
    assert seen == [False]


def test_run_source_big_source_unchanged_raw_not_stored_again(
    conn: Conn, store: LocalRawStore
) -> None:
    big = record(big=True)
    run_source(conn, store, big, FakeAdapter(b"a"), NOW)
    assert run_source(conn, store, big, FakeAdapter(b"a"), LATER) == "unchanged"
    # Design: a big source keeps its raw file only until its edition is live.
    assert not store.has(SOURCE, sha(b"a"))
    assert _state(conn) == (LATER, True, None)


def test_run_source_naive_now_refused_before_fetch(conn: Conn, store: LocalRawStore) -> None:
    adapter = FakeAdapter(b"a")
    with pytest.raises(ValueError, match="time zone"):
        run_source(conn, store, record(), adapter, datetime(2026, 12, 9))  # noqa: DTZ001
    assert adapter.fetches == 0


def test_run_source_older_now_keeps_newer_confirmation(conn: Conn, store: LocalRawStore) -> None:
    # A slow run that waited for the lock finishes after a newer one: last-confirmed stays.
    run_source(conn, store, record(), FakeAdapter(b"a"), LATER)
    assert run_source(conn, store, record(), FakeAdapter(b"a"), NOW) == "unchanged"
    assert _state(conn) == (LATER, True, None)


def test_run_source_lock_held_while_checks_run(
    conn: Conn, store: LocalRawStore, psycopg_url: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    # load_candidate takes the lock itself, so the probe during loading alone does not prove
    # one hold across load, checks and switch; this probe runs between load and checks.
    from vestagraph_pipeline import run as run_module
    from vestagraph_pipeline.checks import run_checks

    seen: list[bool] = []

    def probing_checks(*args: Any, **kwargs: Any) -> Any:
        with psycopg.connect(psycopg_url, autocommit=True) as other:
            row = other.execute(
                "SELECT pg_try_advisory_lock(hashtextextended(%s, 0))",
                (f"vestagraph-pipeline:{SOURCE}",),
            ).fetchone()
            assert row is not None
            seen.append(bool(row[0]))
        return run_checks(*args, **kwargs)

    monkeypatch.setattr(run_module, "run_checks", probing_checks)
    assert run_source(conn, store, record(), FakeAdapter(b"a"), NOW) == "live"
    assert seen == [False]


def test_run_source_unexpected_error_recorded_and_reraised(
    conn: Conn, store: LocalRawStore
) -> None:
    with pytest.raises(OSError, match="secret-host"):
        run_source(conn, store, record(), FakeAdapter(OSError("secret-host")), NOW)
    _, ok, failure = _state(conn)
    assert ok is False
    assert failure == "unexpected-error"


def test_run_source_unexpected_error_while_loading_recorded(
    conn: Conn, store: LocalRawStore
) -> None:
    adapter = FakeAdapter(b"a")

    def boom() -> None:
        raise RuntimeError("secret-value")

    adapter.row_hook = boom
    with pytest.raises(RuntimeError, match="secret-value"):
        run_source(conn, store, record(), adapter, NOW)
    assert _state(conn)[1:] == (False, "unexpected-error")


def test_run_source_overlapping_runs_older_download_never_replaces_newer(
    conn: Conn, store: LocalRawStore, psycopg_url: str, tmp_path: Path
) -> None:
    # Codex P1 on #538: run A starts downloading the old publication and stalls; run B downloads
    # the new one. The lock now covers the fetch, so B waits for A, and live data ends as B's.
    order: list[str] = []
    a_started = threading.Event()
    a_release = threading.Event()

    class SlowOld(FakeAdapter):
        def fetch(self, dest: Path) -> None:
            a_started.set()
            assert a_release.wait(30)
            super().fetch(dest)
            order.append("A-fetched")

    class Newer(FakeAdapter):
        def fetch(self, dest: Path) -> None:
            order.append("B-fetching")
            super().fetch(dest)

    def run(adapter: FakeAdapter, root: str) -> None:
        with psycopg.connect(psycopg_url, autocommit=True) as own:
            run_source(own, LocalRawStore(tmp_path / root), record(), adapter, NOW)

    first = threading.Thread(target=run, args=(SlowOld(b"old"), "a"))
    second = threading.Thread(target=run, args=(Newer(b"new"), "b"))
    first.start()
    assert a_started.wait(30)
    second.start()
    second.join(1)  # B must still be waiting for A's lock
    a_release.set()
    first.join(30)
    second.join(30)
    assert order == ["A-fetched", "B-fetching"]
    live = conn.execute("SELECT code FROM area.test_source_current").fetchall()
    assert live == [("new",)]
    assert _editions(conn) == {1: "retired", 2: "live"}


def test_run_source_lock_held_while_fetching(
    conn: Conn, store: LocalRawStore, psycopg_url: str
) -> None:
    seen: list[bool] = []

    class Probing(FakeAdapter):
        def fetch(self, dest: Path) -> None:
            with psycopg.connect(psycopg_url, autocommit=True) as other:
                row = other.execute(
                    "SELECT pg_try_advisory_lock(hashtextextended(%s, 0))",
                    (f"vestagraph-pipeline:{SOURCE}",),
                ).fetchone()
                assert row is not None
                seen.append(bool(row[0]))
            super().fetch(dest)

    run_source(conn, store, record(), Probing(b"a"), NOW)
    assert seen == [False]


def test_run_source_unchanged_fetch_after_failed_downloads_keeps_three_raw_files(
    conn: Conn, store: LocalRawStore
) -> None:
    # Codex P2 on #538: three different failed downloads prune the live edition's raw file; an
    # unchanged fetch stores it again, which must prune too, so no more than three files stay.
    run_source(conn, store, record(), FakeAdapter(b"a"), NOW)
    for content in (b"b", b"c", b"d"):
        failing = FakeAdapter(content, tidy_error="bad")
        assert run_source(conn, store, record(), failing, NOW) == "failed"
    assert not store.has(SOURCE, sha(b"a"))
    assert run_source(conn, store, record(), FakeAdapter(b"a"), LATER) == "unchanged"
    kept = [c for c in (b"a", b"b", b"c", b"d") if store.has(SOURCE, sha(c))]
    assert len(kept) <= 3
    assert store.has(SOURCE, sha(b"a"))


class TypedAdapter(FakeAdapter):
    """Two columns with declared types; each line is `<code>,<number>`."""

    def tidy(self, raw: Path) -> TidyResult:
        lines = raw.read_bytes().decode().splitlines()
        rows = iter([tuple(line.split(",")) for line in lines])
        return TidyResult(
            columns=("code", "count", "ratio"),
            rows=rows,
            publisher_date=None,
            column_types={"count": "integer", "ratio": "numeric"},
        )


def test_run_source_passes_adapter_column_types(conn: Conn, store: LocalRawStore) -> None:
    outcome = run_source(conn, store, record(), TypedAdapter(b"a,7,1e-05\nb,8,2.50"), NOW)
    assert outcome == "live"
    types = conn.execute(
        "SELECT column_name, data_type FROM information_schema.columns "
        "WHERE table_schema = 'area' AND table_name = 'test_source_e1' ORDER BY ordinal_position"
    ).fetchall()
    assert types == [("code", "text"), ("count", "integer"), ("ratio", "numeric")]
    # numeric keeps the published text's scale: 2.50 is not turned into 2.5 or a binary float.
    assert conn.execute(
        "SELECT ratio::text FROM area.test_source_current ORDER BY code"
    ).fetchall() == [
        ("0.00001",),
        ("2.50",),
    ]


def test_load_candidate_bad_value_in_typed_column_fails_and_leaves_nothing(
    conn: Conn, store: LocalRawStore
) -> None:
    outcome = run_source(conn, store, record(), TypedAdapter(b"a,7,1.5\nb,seven,2.5"), NOW)
    assert outcome == "failed"
    assert _state(conn)[2] == "load-error:22P02"
    assert _editions(conn) == {}
    assert _tables(conn) == set()


def test_tidy_result_column_types_default_is_empty() -> None:
    result = TidyResult(columns=("a",), rows=iter([]), publisher_date=None)
    assert dict(result.column_types) == {}


class UniqueAdapter(FakeAdapter):
    def tidy(self, raw: Path) -> TidyResult:
        rows = iter([(line,) for line in raw.read_bytes().decode().splitlines()])
        return TidyResult(
            columns=("code",), rows=rows, publisher_date=None, unique_columns=("code",)
        )


def test_run_source_repeated_unique_value_load_error_23505(
    conn: Conn, store: LocalRawStore
) -> None:
    assert run_source(conn, store, record(), UniqueAdapter(b"a\na"), NOW) == "failed"
    assert _state(conn)[2] == "load-error:23505"
    assert _editions(conn) == {}
    assert _tables(conn) == set()
