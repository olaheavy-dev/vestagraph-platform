"""Recorded crime within 1 mile (police.uk street files), with the forces the search touches
(design, "Crime: forces missing a month"; DA-41, DA-42).

Every place here is around the made-up point P = (500000, 200000), far from the synthetic postcode
directory's own points (around (400000, 300000)). Crimes are given as the WGS84 longitude and
latitude of a grid point (PostGIS converts both ways, so they land back on the same whole metres).
Distances are worked by hand from the grid offsets; 1 mile is 1,609.344 m, so the squared limit is
1,609.344² = 2,589,988.110336 m².
"""

from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Any

from area_read_topics_support import (
    FETCHED_ON,
    REGISTER,
    WORDING,
    Conn,
    add_postcodes,
    check_topic,
    load_source,
    longitude_latitude,
    place,
    source_block,
)
from vestagraph_area.grid import GridPoint
from vestagraph_area_read.builder import build_records
from vestagraph_area_read.topics import ChangelogForces, Edition, TopicContext, TopicRows
from vestagraph_area_read.topics import crime as topic
from vestagraph_pipeline.sources import police_uk_crime

SOURCE = "police-uk-crime"
MONTH = "2026-10"
PUBLISHED = date(2026, 10, 1)
P = GridPoint(500_000, 200_000)
FORCES = {"E23999101": "force-a", "E23999102": "force-b", "E23999103": "force-c"}
READ = ChangelogForces(MONTH, frozenset())
CONTEXT = TopicContext(police_force_areas=FORCES, changelog_forces=READ)
HERE = place(postcode="NC1 1AA", point=P, police_force="E23999101")


def _at(east: int, north: int) -> GridPoint:
    return GridPoint(P.easting + east, P.northing + north)


def _postcode(pcds: str, point: GridPoint, pfa: str) -> tuple[Any, ...]:
    return (
        pcds, "198001", None, point.easting, point.northing, 1, "E92000001",
        "E06999001", "E01999001", "E01999011", "E01999021", pfa,
    )  # fmt: skip


def _crime(conn: Conn, force: str, crime_type: str, point: GridPoint | None) -> tuple[Any, ...]:
    if point is None:
        return (force, MONTH, crime_type, None, None)
    longitude, latitude = longitude_latitude(conn, point)
    return (force, MONTH, crime_type, longitude, latitude)


def _load(conn: Conn, tmp_path: Path, crimes: list[tuple[Any, ...]]) -> Edition:
    add_postcodes(conn, [_postcode("NC1 1AA", P, "E23999101")])
    columns = police_uk_crime.COLUMNS
    return load_source(
        conn, tmp_path, SOURCE, columns, crimes, police_uk_crime.COLUMN_TYPES, PUBLISHED
    )


def _three_crimes(conn: Conn) -> list[tuple[Any, ...]]:
    """Burglary at (100, 0) and (0, 200), drugs at (300, 400): 100 m, 200 m and 500 m from P."""
    return [
        _crime(conn, "force-a", "Burglary", _at(100, 0)),
        _crime(conn, "force-a", "Burglary", _at(0, 200)),
        _crime(conn, "force-a", "Drugs", _at(300, 400)),
    ]


def test_crime_rows_found_recorded(loaded: Conn, tmp_path: Path) -> None:
    """Counted by hand: burglary 2, drugs 1, in the published category order (burglary before
    drugs). force-a published 3 crimes, all with a location: share 0, so no note."""
    _load(loaded, tmp_path, _three_crimes(loaded))
    records, counter = check_topic(loaded, topic, HERE, CONTEXT)
    assert records == [
        {
            "id": "NC1-1AA-AREA-CRIME-1",
            "postcode": "NC1 1AA",
            "topic": "crime",
            "status": "recorded",
            "label": "Recorded crime counts, 2026-10",
            "level": {"kind": "radius", "radiusMetres": 1609.344},
            "coverage": WORDING["crime"]["coverage"],
            "doesNotEstablish": WORDING["crime"]["doesNotEstablish"],
            "value": {
                "month": "2026-10",
                "counts": [
                    {"category": "burglary", "count": 2},
                    {"category": "drugs", "count": 1},
                ],
                "forces": [
                    {
                        "force": "force-a",
                        "crimesWithLocation": 3,
                        "crimesWithoutLocation": 0,
                        "showsUnlocatedNote": False,
                    }
                ],
            },
            "sourceId": SOURCE,
            "source": source_block(SOURCE, "2026-10-01"),
        }
    ]
    assert counter.counts == []


def test_crime_covered_no_rows_no_record_in_source(loaded: Conn, tmp_path: Path) -> None:
    """One crime at (1138, 1138): 1138² + 1138² = 2,590,088 > 2,589,988.110336, outside the mile.
    Covered, every touched force supplied the month, nothing inside: no record, never a zero."""
    _load(loaded, tmp_path, [_crime(loaded, "force-a", "Robbery", _at(1138, 1138))])
    records, counter = check_topic(loaded, topic, HERE, CONTEXT)
    (record,) = records
    assert record["status"] == "no-record-in-source"
    assert "value" not in record
    assert record["label"] == "No recorded crimes nearby in this source"
    assert counter.counts == []


def test_crime_points_outside_mile_not_counted(loaded: Conn, tmp_path: Path) -> None:
    """(1138, 1138) is outside (2,590,088 > 2,589,988.110336) although it rounds to 1,609 m;
    (1137, 1138) is inside: 1137² + 1138² = 1,292,769 + 1,295,044 = 2,587,813 < 2,589,988.110336."""
    crimes = [
        _crime(loaded, "force-a", "Robbery", _at(1138, 1138)),
        _crime(loaded, "force-a", "Robbery", _at(1137, 1138)),
    ]
    _load(loaded, tmp_path, crimes)
    records, _ = check_topic(loaded, topic, HERE, CONTEXT)
    (record,) = records
    assert record["value"]["counts"] == [{"category": "robbery", "count": 1}]


def test_crime_unknown_code_source_failed_counted(loaded: Conn, tmp_path: Path) -> None:
    """The postcode's own force code is not in the mapping (as a Scottish code near the border
    is): not known, counted as an unknown code."""
    _load(loaded, tmp_path, _three_crimes(loaded))
    records, counter = check_topic(
        loaded, topic, place(postcode="NC1 1AA", point=P, police_force="E23999999"), CONTEXT
    )
    (record,) = records
    assert record["status"] == "source-failed"
    assert "value" not in record
    assert record["label"] == "Recorded crime lookup failed; not known right now"
    assert counter.counts == [(SOURCE, "unknown-code")]


def test_crime_outside_coverage_not_covered(loaded: Conn, tmp_path: Path) -> None:
    _load(loaded, tmp_path, _three_crimes(loaded))
    scotland = place(postcode="NC1 1AA", point=P, country="S92000003")
    records, counter = check_topic(loaded, topic, scotland, CONTEXT)
    assert [r["status"] for r in records] == ["not-covered"]
    assert counter.counts == []


def test_crime_touched_force_missing_month_source_failed(loaded: Conn, tmp_path: Path) -> None:
    """A live postcode at (1137, 1138), inside the mile (2,587,813 < 2,589,988.110336), is in
    force-b, which supplied no street file this month: the count would be too low, so not known,
    counted as force-missing."""
    _load(loaded, tmp_path, _three_crimes(loaded))
    add_postcodes(loaded, [_postcode("NC1 1AB", _at(1137, 1138), "E23999102")])
    records, counter = check_topic(loaded, topic, HERE, CONTEXT)
    assert [r["status"] for r in records] == ["source-failed"]
    assert counter.counts == [(SOURCE, "force-missing")]


def test_crime_force_beyond_mile_not_touched(loaded: Conn, tmp_path: Path) -> None:
    """A live postcode at (1138, 1138), outside the mile, is in force-c (missing this month), and
    a retired one inside it is in force-b: neither is touched, so the count is recorded."""
    _load(loaded, tmp_path, _three_crimes(loaded))
    retired = list(_postcode("NC1 1AC", _at(10, 10), "E23999102"))
    retired[2] = "202001"  # DOTERM 2020-01, not older than DOINTR 1980-01: retired
    add_postcodes(loaded, [_postcode("NC1 1AB", _at(1138, 1138), "E23999103"), tuple(retired)])
    records, counter = check_topic(loaded, topic, HERE, CONTEXT)
    assert [r["status"] for r in records] == ["recorded"]
    assert counter.counts == []


def test_crime_force_named_in_changelog_reads_not_known(loaded: Conn, tmp_path: Path) -> None:
    """DA-41: force-a supplied the month but police.uk's changelog names it for the month: not
    known. A list that names another force: recorded. No list read, or one for another month:
    not known. None of these is counted (the counter counts unknown codes and missing forces)."""
    _load(loaded, tmp_path, _three_crimes(loaded))

    def status(changelog: ChangelogForces | None) -> str:
        context = TopicContext(police_force_areas=FORCES, changelog_forces=changelog)
        records, counter = check_topic(loaded, topic, HERE, context)
        assert counter.counts == []
        (record,) = records
        return str(record["status"])

    assert status(ChangelogForces(MONTH, frozenset({"force-a"}))) == "source-failed"
    assert status(ChangelogForces(MONTH, frozenset({"force-z"}))) == "recorded"
    assert status(None) == "source-failed"
    assert status(ChangelogForces("2026-09", frozenset())) == "source-failed"


def test_crime_zeroed_coordinates_not_counted(loaded: Conn, tmp_path: Path) -> None:
    """police.uk zeroes the co-ordinates of a crime it cannot place within 20 km (About). Such a
    crime is never counted, and it counts as one without a location: force-a has 3 placed crimes
    and 1 zeroed, so 3 with and 1 without."""
    crimes = [*_three_crimes(loaded), ("force-a", MONTH, "Burglary", "0", "0")]
    _load(loaded, tmp_path, crimes)
    records, _ = check_topic(loaded, topic, HERE, CONTEXT)
    (record,) = records
    assert record["value"]["counts"] == [
        {"category": "burglary", "count": 2},
        {"category": "drugs", "count": 1},
    ]
    assert record["value"]["forces"][0]["crimesWithLocation"] == 3
    assert record["value"]["forces"][0]["crimesWithoutLocation"] == 1
    # Even a zeroed crime whose converted point fell inside the mile is never counted.
    survey = topic.Survey(
        forces=(topic.ForceMonth("force-a", MONTH, 3, 1),),
        crimes=(("Burglary", 0, 0, P.easting, P.northing),),  # type: ignore[arg-type]
    )
    assert topic.crime_points(HERE, survey) == []


def test_crime_month_is_publisher_month(loaded: Conn, tmp_path: Path) -> None:
    """The month shown is the edition's: the adapter sets the publisher date to the first day of
    the newest month folder (2026-10-01), so the month is 2026-10 and the source date 2026-10-01.
    An edition whose month differs from its rows' month is not known, never shown."""
    edition = _load(loaded, tmp_path, _three_crimes(loaded))
    records, _ = check_topic(loaded, topic, HERE, CONTEXT)
    assert records[0]["value"]["month"] == "2026-10"
    assert records[0]["source"]["date"] == "2026-10-01"

    later = Edition(SOURCE, edition.number, date(2026, 11, 1), edition.fetched_on, 3)
    survey = topic.Survey(forces=(topic.ForceMonth("force-a", MONTH, 3, 0),), crimes=())
    built = build_records(
        HERE,
        [TopicRows("crime", SOURCE, "covered", (survey,))],
        REGISTER,
        {SOURCE: later},
        WORDING,
        checked_on=FETCHED_ON,
    )
    assert [r["status"] for r in built] == ["source-failed"]


def test_crime_unknown_category_source_failed() -> None:
    """A crime type police.uk's category list does not hold cannot be counted, so the topic is not
    known (crime_counts refuses it), never a count that leaves it out."""
    survey = topic.Survey(
        forces=(topic.ForceMonth("force-a", MONTH, 1, 0),),
        crimes=(("Made-up crime type", 1, 1, P.easting, P.northing),),  # type: ignore[arg-type]
    )
    edition = Edition(SOURCE, 1, PUBLISHED, FETCHED_ON, 1)
    built = build_records(
        HERE,
        [TopicRows("crime", SOURCE, "covered", (survey,))],
        REGISTER,
        {SOURCE: edition},
        WORDING,
        checked_on=FETCHED_ON,
    )
    assert [r["status"] for r in built] == ["source-failed"]


def _far(conn: Conn, count: int) -> list[tuple[Any, ...]]:
    """`count` located crimes 10 km east of P: published by force-a, far outside the mile."""
    return [_crime(conn, "force-a", "Shoplifting", _at(10_000, 0))] * count


def test_crime_force_with_unlocated_share_at_threshold_shows_note(
    loaded: Conn, tmp_path: Path
) -> None:
    """force-a: 3 crimes near P + 96 far away = 99 with a location, 1 without: share
    1 / (99 + 1) = 1/100, exactly 1%, so the note shows (DA-42)."""
    crimes = [*_three_crimes(loaded), *_far(loaded, 96), _crime(loaded, "force-a", "Drugs", None)]
    _load(loaded, tmp_path, crimes)
    records, _ = check_topic(loaded, topic, HERE, CONTEXT)
    (record,) = records
    assert record["note"] == WORDING["crime"]["unlocatedNote"]
    assert record["value"]["forces"] == [
        {
            "force": "force-a",
            "crimesWithLocation": 99,
            "crimesWithoutLocation": 1,
            "showsUnlocatedNote": True,
        }
    ]


def test_crime_force_without_unlocated_crimes_no_note(loaded: Conn, tmp_path: Path) -> None:
    """force-a: 99 with a location, 0 without: share 0/99 = 0, under 1%, so no note."""
    _load(loaded, tmp_path, [*_three_crimes(loaded), *_far(loaded, 96)])
    records, _ = check_topic(loaded, topic, HERE, CONTEXT)
    (record,) = records
    assert "note" not in record
    assert record["value"]["forces"][0]["showsUnlocatedNote"] is False


def test_crime_note_never_changes_the_count(loaded: Conn, tmp_path: Path) -> None:
    """The same three crimes near P, with 2,000 more published without a location (as Avon and
    Somerset's are): the note shows, the counts stay burglary 2, drugs 1."""
    unlocated = [_crime(loaded, "force-a", "Burglary", None)] * 2000
    _load(loaded, tmp_path, [*_three_crimes(loaded), *unlocated])
    records, _ = check_topic(loaded, topic, HERE, CONTEXT)
    (record,) = records
    assert "note" in record
    assert record["value"]["counts"] == [
        {"category": "burglary", "count": 2},
        {"category": "drugs", "count": 1},
    ]


def test_crime_record_validates_against_schema(loaded: Conn, tmp_path: Path) -> None:
    """`check_topic` validates each record; one of each status here: recorded, source-failed (no
    changelog list), not-covered (Scotland), and no-record-in-source (a place with no crime within
    the mile: (20000, 0) is 20 km from every crime loaded)."""
    _load(loaded, tmp_path, _three_crimes(loaded))
    far = place(postcode="NC1 1AA", point=_at(20_000, 0), police_force="E23999101")
    cases = [
        (HERE, CONTEXT, "recorded"),
        (HERE, TopicContext(police_force_areas=FORCES), "source-failed"),
        (place(postcode="NC1 1AA", point=P, country="S92000003"), CONTEXT, "not-covered"),
        (far, CONTEXT, "no-record-in-source"),
    ]
    for where, context, status in cases:
        records, _ = check_topic(loaded, topic, where, context)
        assert [r["status"] for r in records] == [status]


def test_crime_unmapped_neighbouring_force_source_failed(loaded: Conn, tmp_path: Path) -> None:
    """A live Scottish postcode at (1137, 1138), inside the mile (2,587,813 < 2,589,988.110336),
    is in police force area S23000009, which police.uk publishes no street files for and the
    mapping does not hold: the count would leave Scotland out, so not known, counted."""
    _load(loaded, tmp_path, _three_crimes(loaded))
    scottish = list(_postcode("NC1 1AD", _at(1137, 1138), "S23000009"))
    scottish[6] = "S92000003"
    add_postcodes(loaded, [tuple(scottish)])
    records, counter = check_topic(loaded, topic, HERE, CONTEXT)
    assert [r["status"] for r in records] == ["source-failed"]
    assert counter.counts == [(SOURCE, "unknown-code")]


def test_crime_btp_rows_not_counted(loaded: Conn, tmp_path: Path) -> None:
    """DA-44 (founder, 11 Dec 2026, "Always leave BTP out (Recommended)"): British Transport
    Police (`btp` in the archive's file names) has no police force area, so a missing BTP month
    cannot be detected. Its rows are never counted, never in the forces' shares and never a
    touched force: the same three crimes with BTP rows next to P (one located at (50, 50), one
    without a location) give exactly the answer the three alone give."""
    with_btp = [
        *_three_crimes(loaded),
        _crime(loaded, "btp", "Theft from the person", _at(50, 50)),
        _crime(loaded, "btp", "Robbery", None),
    ]
    _load(loaded, tmp_path, with_btp)
    records, counter = check_topic(loaded, topic, HERE, CONTEXT)
    (record,) = records
    assert record["status"] == "recorded"
    # The answer the three crimes alone give (test_crime_rows_found_recorded).
    assert record["value"]["counts"] == [
        {"category": "burglary", "count": 2},
        {"category": "drugs", "count": 1},
    ]
    assert record["value"]["forces"] == [
        {
            "force": "force-a",
            "crimesWithLocation": 3,
            "crimesWithoutLocation": 0,
            "showsUnlocatedNote": False,
        }
    ]
    assert "note" not in record
    assert counter.counts == []
