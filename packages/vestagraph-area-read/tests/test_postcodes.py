"""The postcode lookup over the ONS Postcode Directory (decision 0061, DA-06; ticket B2-6, moved
into the read package by R5).

The sample directory is made up: it holds no real ONSPD content and its postcodes use the unused
`NB` area. Facts about the directory are in `postcodes.py`.
"""

import json
import logging
import traceback
from pathlib import Path
from typing import Any

import psycopg
import pytest
from area_read_support import Conn
from vestagraph_area_read import postcodes
from vestagraph_area_read.postcodes import PostcodeLookupFailed, lookup_postcode, normalise_postcode


def test_normalise_postcode_mixed_case_spacing_canonical() -> None:
    assert normalise_postcode(" nb1  4xy ") == "NB1 4XY"


def test_normalise_postcode_no_space_canonical() -> None:
    assert normalise_postcode("nb14xy") == "NB1 4XY"


def test_normalise_postcode_letters_only_none() -> None:
    assert normalise_postcode("hello") is None


def test_normalise_postcode_second_letter_i_none() -> None:
    # FE-90: the second letter of an outward code is A to H or J to Y.
    assert normalise_postcode("NI1 4XY") is None


def test_normalise_postcode_gir_allowed() -> None:
    assert normalise_postcode("gir0aa") == "GIR 0AA"


def _format_cases() -> list[dict[str, Any]]:
    path = Path(__file__).parents[2] / "fixtures" / "test-cases" / "postcode-format.json"
    cases: list[dict[str, Any]] = json.loads(path.read_text())["cases"]
    return cases


@pytest.mark.parametrize("case", _format_cases(), ids=lambda case: str(case["id"]))
def test_normalise_postcode_fe90_worked_cases_agree(case: dict[str, Any]) -> None:
    # The same worked cases the web app's rule is tested against.
    expected = case["normalised"] if case["complete"] else None
    assert normalise_postcode(case["input"]) == expected


def test_lookup_postcode_live_england_found(loaded: Conn) -> None:
    result = lookup_postcode(loaded, " nb1  4xy")
    assert result.outcome == "found"
    assert result.postcode == "NB1 4XY"
    assert (result.easting, result.northing) == (400000, 300000)
    assert result.quality == 1
    assert result.council == "E06999001"
    assert (result.lsoa01, result.lsoa11, result.lsoa21) == (
        "E01999001",
        "E01999011",
        "E01999021",
    )
    assert result.police_force == "E23999001"
    assert result.retired_on is None


def test_lookup_postcode_terminated_retired(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB2 1AA")
    assert result.outcome == "retired"
    assert result.retired_on == "2020-03"


def test_lookup_postcode_reintroduced_after_termination_found(loaded: Conn) -> None:
    # DOINTR (2020-01) is newer than DOTERM (2015-01): the postcode is live again.
    result = lookup_postcode(loaded, "NB3 1AA")
    assert result.outcome == "found"
    assert result.retired_on is None


def test_lookup_postcode_not_in_directory_unknown(loaded: Conn) -> None:
    assert lookup_postcode(loaded, "NB1 9ZZ").outcome == "unknown"


def test_lookup_postcode_malformed_not_a_postcode(loaded: Conn) -> None:
    assert lookup_postcode(loaded, "hello").outcome == "not-a-postcode"


def test_lookup_postcode_wales_not_covered_nation(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB6 1AA")
    assert (result.outcome, result.nation) == ("not-covered-nation", "wales")


def test_lookup_postcode_scotland_not_covered_nation(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB7 1AA")
    assert (result.outcome, result.nation) == ("not-covered-nation", "scotland")


def test_lookup_postcode_wales_sector_mean_not_covered_nation(loaded: Conn) -> None:
    # Founder, 9 Dec 2026, "Nation first (Recommended)": the nation is checked before no-location,
    # so a Welsh postcode with marker 6 is "not covered", never "no location".
    result = lookup_postcode(loaded, "NB10 1AA")
    assert (result.outcome, result.nation) == ("not-covered-nation", "wales")


def test_lookup_postcode_scotland_no_grid_reference_not_covered_nation(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB11 1AA")
    assert (result.outcome, result.nation) == ("not-covered-nation", "scotland")


def test_lookup_postcode_doterm_equal_to_dointr_retired(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB12 1AA")
    assert (result.outcome, result.retired_on) == ("retired", "2020-01")


def test_lookup_postcode_england_point_blank_marker_no_location(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB13 1AA")
    assert result.outcome == "no-location"
    assert result.easting is None


def test_lookup_postcode_england_marker_1_blank_easting_no_location(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB14 1AA")
    assert result.outcome == "no-location"
    assert result.northing is None


class _OneRow:
    def __init__(self, row: tuple[Any, ...]) -> None:
        self._row = row

    def execute(self, query: object, params: tuple[str, ...]) -> _OneRow:
        return self

    def fetchone(self) -> tuple[Any, ...]:
        return self._row


def test_lookup_postcode_unexpected_country_code_lookup_failed() -> None:
    # Not "unknown": the web app words that as "may be too new", which is untrue here.
    row = (None, None, 400000, 300000, 1, "X99999999", None, None, None, None, None, None)
    with pytest.raises(PostcodeLookupFailed) as caught:
        lookup_postcode(_OneRow(row), "NB1 4XY")  # type: ignore[arg-type]
    assert str(caught.value) == "postcode lookup failed"


def test_lookup_postcode_bt_not_covered_ni(loaded: Conn) -> None:
    # Northern Ireland rows are never loaded, so the prefix alone decides.
    result = lookup_postcode(loaded, "BT1 1AA")
    assert (result.outcome, result.nation) == ("not-covered-ni", "northern-ireland")


def test_lookup_postcode_channel_islands_not_covered_crown_dependency(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB8 1AA")
    assert (result.outcome, result.nation) == ("not-covered-crown-dependency", "crown-dependency")


def test_lookup_channel_islands_code_place_channel_islands(loaded: Conn) -> None:
    # CTRY L93000001 (ONSPD User Guide, February 2025, field table, CTRY row).
    assert lookup_postcode(loaded, "NB8 1AA").place == "channel-islands"


def test_lookup_isle_of_man_code_place_isle_of_man(loaded: Conn) -> None:
    # CTRY M83000003 (same row).
    assert lookup_postcode(loaded, "NB9 1AA").place == "isle-of-man"


def test_lookup_other_nations_no_place(loaded: Conn) -> None:
    # Wales, Scotland and Northern Ireland name a nation and no place. An unknown country code is
    # refused, never guessed: test_lookup_postcode_unexpected_country_code_lookup_failed.
    assert lookup_postcode(loaded, "NB6 1AA").place is None
    assert lookup_postcode(loaded, "NB7 1AA").place is None
    assert lookup_postcode(loaded, "BT1 1AA").place is None


def test_lookup_postcode_isle_of_man_not_covered_crown_dependency(loaded: Conn) -> None:
    assert lookup_postcode(loaded, "NB9 1AA").outcome == "not-covered-crown-dependency"


def test_lookup_postcode_no_grid_reference_no_location(loaded: Conn) -> None:
    assert lookup_postcode(loaded, "NB4 1AA").outcome == "no-location"


def test_lookup_postcode_sector_mean_no_location(loaded: Conn) -> None:
    # Marker 6 has a point, but it is the sector's mean, so no distance can be quoted.
    result = lookup_postcode(loaded, "NB5 1AA")
    assert result.outcome == "no-location"
    assert result.easting is None
    assert result.northing is None


def test_lookup_postcode_northern_ireland_row_never_loaded(loaded: Conn) -> None:
    assert lookup_postcode(loaded, "NB0 1AA").outcome == "unknown"


# --- privacy ------------------------------------------------------------------------------


def test_lookup_postcode_query_binds_text_with_no_cast() -> None:
    query = postcodes._QUERY
    assert "pcds = %s" in query
    assert "::" not in query
    assert "cast" not in query.lower()
    assert "lower(" not in query.lower()
    assert "upper(" not in query.lower()


def test_lookup_postcode_any_outcome_postcode_not_logged(
    loaded: Conn, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    for text in ("NB1 4XY", "NB2 1AA", "NB1 9ZZ", "hello", "BT1 1AA", "NB6 1AA", "NB4 1AA"):
        lookup_postcode(loaded, text)
    assert "NB1" not in caplog.text
    assert "4XY" not in caplog.text
    assert "9ZZ" not in caplog.text


class _ExplodingConnection:
    """Raises a database error whose message repeats the bound value, as PostgreSQL's can."""

    def execute(self, query: object, params: tuple[str, ...]) -> Any:
        raise psycopg.errors.DataException(f'invalid input "{params[0]}"')


def test_lookup_postcode_database_error_postcode_absent() -> None:
    with pytest.raises(PostcodeLookupFailed) as caught:
        lookup_postcode(_ExplodingConnection(), "NB1 4XY")  # type: ignore[arg-type]
    error = caught.value
    assert str(error) == "postcode lookup failed"
    assert error.__cause__ is None
    assert error.__context__ is None
    assert "NB1" not in "".join(traceback.format_exception_only(error))


def test_lookup_postcode_real_database_error_postcode_absent(conn: Conn) -> None:
    # No postcode directory is loaded here, so the view is missing: a real PostgreSQL error.
    with pytest.raises(PostcodeLookupFailed) as caught:
        lookup_postcode(conn, "NB1 4XY")
    assert caught.value.__cause__ is None
    assert caught.value.__context__ is None
    assert "NB1" not in "".join(traceback.format_exception_only(caught.value))


def test_lookup_postcode_query_uses_the_pcds_unique_index(loaded: Conn) -> None:
    # With sequential scans switched off the planner must pick an index if the predicate can use
    # one; a cast or function on `pcds` would force a sequential scan and fail this. (psycopg
    # puts the value into the statement here, so this proves the plan, not the wire format; the
    # wire format is proved by the recorded-SQL tests.)
    loaded.execute("SET enable_seqscan = off")
    plan = "\n".join(
        str(row[0]) for row in loaded.execute("EXPLAIN " + postcodes._QUERY, ("NB1 4XY",))
    )
    assert "Index Scan" in plan or "Index Only Scan" in plan
    assert "Seq Scan" not in plan
