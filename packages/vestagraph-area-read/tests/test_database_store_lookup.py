"""The database store's postcode lookup and the found postcode's own point and codes (R5; topics
come in R6, found answers in R7: test_database_store_found.py). Run against the pipeline's PostGIS
test database with the synthetic postcode directory loaded through the pipeline's own load and
switch.

Each outcome of the lookup becomes one store answer; the typed postcode appears in no SQL text,
no exception and no log line (decisions 0014 and 0046).
"""

from __future__ import annotations

import logging
import traceback
from contextlib import nullcontext
from pathlib import Path
from typing import Any

import psycopg
import pytest
from area_read_support import Conn
from vestagraph_area_read.database_store import DatabaseAreaStore, _not_found_answer
from vestagraph_area_read.postcodes import PostcodeLookupFailed, PostcodeResult
from vestagraph_area_read.reference import load_reference
from vestagraph_area_read.store import NoLocation, NotCovered, NotFound, Retired

REFERENCE = load_reference(Path(__file__).resolve().parents[2] / "fixtures")


class _RecordingConnection:
    """Passes every statement to a real connection and keeps its text and parameters."""

    def __init__(self, inner: Conn) -> None:
        self._inner = inner
        self.statements: list[str] = []
        self.parameters: list[Any] = []

    def execute(self, query: str, params: Any = None) -> Any:
        self.statements.append(query)
        self.parameters.append(params)
        return self._inner.execute(query, params)


def _store(conn: Any) -> DatabaseAreaStore:
    return DatabaseAreaStore(lambda: nullcontext(conn), reference=REFERENCE)


def test_database_store_found_point_and_codes(loaded: Conn) -> None:
    result = _store(loaded).lookup(" nb1  4xy")
    assert result.outcome == "found"
    assert result.postcode == "NB1 4XY"
    assert (result.easting, result.northing) == (400000, 300000)
    # The grid columns are integers in the database (#536), which GridPoint requires.
    assert isinstance(result.easting, int)
    assert isinstance(result.northing, int)
    assert result.council == "E06999001"
    assert (result.lsoa01, result.lsoa11, result.lsoa21) == (
        "E01999001",
        "E01999011",
        "E01999021",
    )
    assert result.police_force == "E23999001"
    assert result.council_name == "Northbridge"  # from ONSPD's council names file


def test_database_store_wales_not_covered(loaded: Conn) -> None:
    assert _store(loaded).check("NB6 1AA") == NotCovered("wales")


def test_database_store_scotland_not_covered(loaded: Conn) -> None:
    assert _store(loaded).check("NB7 1AA") == NotCovered("scotland")


def test_database_store_bt_northern_ireland_not_covered(loaded: Conn) -> None:
    assert _store(loaded).check("BT1 1AA") == NotCovered("northern-ireland")


def test_database_store_jersey_crown_dependency_not_covered(loaded: Conn) -> None:
    # CTRY L93000001 is the Channel Islands.
    assert _store(loaded).check("NB8 1AA") == NotCovered("crown-dependency", "channel-islands")


def test_database_store_isle_of_man_crown_dependency_not_covered(loaded: Conn) -> None:
    # CTRY M83000003 is the Isle of Man.
    assert _store(loaded).check("NB9 1AA") == NotCovered("crown-dependency", "isle-of-man")


def test_database_store_retired_has_month(loaded: Conn) -> None:
    assert _store(loaded).check("NB2 1AA") == Retired("2020-03")


def test_database_store_reintroduced_after_termination_found(loaded: Conn) -> None:
    # DOINTR (2020-01) is newer than DOTERM (2015-01): live again, so not "retired".
    assert _store(loaded).lookup("NB3 1AA").outcome == "found"


def test_database_store_no_grid_reference_no_location(loaded: Conn) -> None:
    assert _store(loaded).check("NB4 1AA") == NoLocation()


def test_database_store_sector_mean_no_location(loaded: Conn) -> None:
    assert _store(loaded).check("NB5 1AA") == NoLocation()


def test_database_store_unknown_not_found(loaded: Conn) -> None:
    assert _store(loaded).check("NB1 9ZZ") == NotFound()


def test_database_store_sql_text_never_holds_postcode(loaded: Conn) -> None:
    recorder = _RecordingConnection(loaded)
    store = _store(recorder)
    for typed in ("NB1 4XY", "NB2 1AA", "NB1 9ZZ", "NB6 1AA", "NB4 1AA"):
        store.lookup(typed)
    assert recorder.statements
    for statement in recorder.statements:
        assert "NB" not in statement
        assert "4XY" not in statement


def test_database_store_postcode_bound_as_text_no_cast(loaded: Conn) -> None:
    recorder = _RecordingConnection(loaded)
    _store(recorder).lookup("nb1 4xy")
    assert len(recorder.statements) == 1
    statement = recorder.statements[0]
    assert "pcds = %s" in statement  # the column compared with the parameter directly
    assert "::" not in statement
    assert "cast" not in statement.lower()
    assert recorder.parameters == [("NB1 4XY",)]  # one text parameter, the normalised postcode


def test_database_store_connection_error_postcode_absent(
    caplog: pytest.LogCaptureFixture,
) -> None:
    def refuse() -> Any:
        raise psycopg.OperationalError("could not connect")

    caplog.set_level(logging.DEBUG)
    with pytest.raises(PostcodeLookupFailed) as caught:
        DatabaseAreaStore(refuse, reference=REFERENCE).check("NB1 4XY")
    error = caught.value
    assert (error.__cause__, error.__context__) == (None, None)
    assert "NB1" not in "".join(traceback.format_exception_only(error)) + caplog.text


@pytest.mark.parametrize(
    "result",
    [
        PostcodeResult("not-covered-crown-dependency", "NB8 1AA", nation="crown-dependency"),
        PostcodeResult("not-covered-nation", "NB6 1AA", nation="wales", place="isle-of-man"),
    ],
    ids=["crown-without-place", "other-nation-with-place"],
)
def test_not_found_answer_crown_place_mismatch_lookup_failed(result: PostcodeResult) -> None:
    # Never a guessed place (rule 7); the message is fixed and holds no postcode.
    with pytest.raises(PostcodeLookupFailed) as caught:
        _not_found_answer(result)
    assert str(caught.value) == "postcode lookup failed"
