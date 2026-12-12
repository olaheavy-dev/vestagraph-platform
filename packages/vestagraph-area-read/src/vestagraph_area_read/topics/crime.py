"""Recorded crime within 1 mile: police.uk's street-level crime files (`crime`).

Join: the postcode's point, and the police forces the search touches (design, "Crime: forces
missing a month"). The touched forces are the distinct `PFA` codes of live ONSPD postcodes whose
usable points are `within()` 1 mile of the postcode's point (the postcode's own force always
counts), mapped to police.uk ids by `police-force-areas.json`. Coverage: England and Wales.

The outcome, in this order:

1. a place outside England and Wales: `not-covered`;
2. a touched force code the mapping does not hold (Scotland near the border, a new
   code): unknown code, `source-failed`, counted;
3. a touched force with no rows in the month (it did not supply it, B2-7b): `source-failed`,
   counted as `force-missing`;
4. DA-41: no changelog list for the edition's month, or a touched force the list names (late,
   partial or refreshed data): `source-failed` ("Not known right now"), not counted;
5. otherwise covered: the crimes `within()` 1 mile are counted by `vestagraph_area.crime_counts`
   (none gives `no-record-in-source`, never a zero count).

DA-44 (founder, 11 Dec 2026, "Always leave BTP out (Recommended)"): the British Transport Police
(`btp` in the archive's file names) has no police force area, so a month it did not supply cannot
be detected; its rows are never counted, never in a force's share and never a touched force, so
counts stay consistent and are never silently lower. The wording's "does not establish" line says
so.

DA-42: for each touched force, the month's crimes with and without a usable location; when
`vestagraph_area.shows_unlocated_note` is true for any of them, the record carries the wording's
note. The count never changes because of it. A crime whose co-ordinates the publisher zeroed (it
could not be placed, police.uk About) is never counted and counts as one without a location.

Points: police.uk publishes longitude and latitude (WGS84). The postcode's point is converted to
WGS84 first (PostGIS), and SQL selects the crimes inside a box of ±0.05° longitude and ±0.03°
latitude around it (bound as `numeric`, so the `latitude` index is used), converting each to whole
British National Grid metres with PostGIS (`ST_Transform` to EPSG:27700, rounded): an input
conversion, never a shown figure. PROJ uses its best available transformation; without the OSTN15
grid installed that is a Helmert fit with an error of a few metres, accepted for a 1-mile count of
points police.uk has already moved to anonymous map points. The box is wider than the mile
everywhere in England: 1° of latitude is at least 110.5 km, so 0.03° is at least 3,316 m; 1° of
longitude is 111.3 km times cos(latitude), at least 62.4 km at 55.9° N (north of England's northern
tip), so 0.05° is at least 3,120 m; both exceed 1,609.344 m. Whether a crime is inside the mile is
decided by `vestagraph_area.within()`. The postcode directory's box is ±1,610 m on whole metres,
also wider than 1,609.344 m.

The force counts are row counts the database makes for the forces touched (inputs to
`unlocated_share`; reading every row of a large force to count it in Python would move about
100,000 rows per check). The edition's `force` index serves them.

Call `read` (as R7 does): it surveys the forces once. `coverage` and `fetch` each run the survey
again, so a caller using both repeats the force counts.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from vestagraph_area.crime import (
    CRIME_SEARCH_LIMIT_METRES,
    CrimePoint,
    crime_counts,
    shows_unlocated_note,
    unlocated_share,
)
from vestagraph_area.grid import GridPoint, within
from vestagraph_area.records import InvalidAreaDataError

from vestagraph_area_read.topics import (
    ENGLAND,
    WALES,
    Connection,
    Coverage,
    Edition,
    Entry,
    Place,
    TopicContext,
)

RECORD_TOPIC = "crime"
SOURCE_ID = "police-uk-crime"
JOIN = "OSEAST1M, OSNRTH1M and PFA"

COVERED_COUNTRIES = (ENGLAND, WALES)

# police.uk's crime category names (the street files' `Crime type`) to its category ids, as its
# crime-categories method pairs them (https://data.police.uk/api/crime-categories?date=2026-10,
# read 11 Dec 2026; "All crime" is a total, not a type). A name not listed reaches crime_counts
# unchanged, which refuses it, so the topic reads not known.
CATEGORY_IDS: dict[str, str] = {
    "Anti-social behaviour": "anti-social-behaviour",
    "Bicycle theft": "bicycle-theft",
    "Burglary": "burglary",
    "Criminal damage and arson": "criminal-damage-arson",
    "Drugs": "drugs",
    "Other theft": "other-theft",
    "Possession of weapons": "possession-of-weapons",
    "Public order": "public-order",
    "Robbery": "robbery",
    "Shoplifting": "shoplifting",
    "Theft from the person": "theft-from-the-person",
    "Vehicle crime": "vehicle-crime",
    "Violence and sexual offences": "violent-crime",
    "Other crime": "other-crime",
}

# DA-44: forces whose rows are never read (no police force area, so a missing month is invisible).
LEFT_OUT_FORCES: tuple[str, ...] = ("btp",)

_BOX_METRES = 1610
_POSTCODES = (
    "SELECT pfa, oseast1m, osnrth1m FROM area.ons_postcode_directory_current "
    "WHERE oseast1m BETWEEN %(west)s AND %(east)s AND osnrth1m BETWEEN %(south)s AND %(north)s "
    "AND (doterm IS NULL OR (dointr IS NOT NULL AND doterm < dointr)) "
    "AND osgrdind NOT IN (6, 9)"
)
# "A usable location" here and in `_zeroed` below must say the same: both co-ordinates present
# and not both zero (police.uk zeroes a crime it cannot place, About).
_FORCES = (
    "SELECT force, month, "
    "count(*) FILTER (WHERE longitude IS NOT NULL AND latitude IS NOT NULL "
    "AND NOT (longitude = 0 AND latitude = 0)), "
    "count(*) FILTER (WHERE longitude IS NULL OR latitude IS NULL "
    "OR (longitude = 0 AND latitude = 0)) "
    "FROM area.police_uk_crime_current "
    "WHERE force = ANY(%(forces)s) AND force <> ALL(%(left_out)s) GROUP BY force, month"
)
_CENTRE = (
    "SELECT round(ST_X(g)::numeric, 8), round(ST_Y(g)::numeric, 8) FROM "
    "(SELECT ST_Transform(ST_SetSRID(ST_MakePoint(%(e)s, %(n)s), 27700), 4326) AS g) s"
)
_CRIMES = (
    "SELECT c.crime_type, c.longitude, c.latitude, "
    "round(ST_X(p.q))::integer, round(ST_Y(p.q))::integer "
    "FROM area.police_uk_crime_current c "
    "CROSS JOIN LATERAL (SELECT ST_Transform(ST_SetSRID(ST_MakePoint("
    "c.longitude::float8, c.latitude::float8), 4326), 27700) AS q) p "
    "WHERE c.latitude BETWEEN %(south)s AND %(north)s "
    "AND c.longitude BETWEEN %(west)s AND %(east)s "
    "AND c.force <> ALL(%(left_out)s)"
)
_LONGITUDE_MARGIN = Decimal("0.05")
_LATITUDE_MARGIN = Decimal("0.03")


@dataclass(frozen=True, slots=True)
class ForceMonth:
    """One touched force's crimes for the month: with and without a usable location."""

    force: str
    month: str
    with_location: int
    without_location: int


@dataclass(frozen=True, slots=True)
class Survey:
    """What the crime topic read: the touched forces' months and the crimes in the box."""

    forces: tuple[ForceMonth, ...]
    crimes: tuple[tuple[str, Decimal | None, Decimal | None, int | None, int | None], ...]


def _touched_codes(conn: Connection, place: Place) -> set[str | None]:
    centre = place.point
    box = {
        "west": centre.easting - _BOX_METRES,
        "east": centre.easting + _BOX_METRES,
        "south": centre.northing - _BOX_METRES,
        "north": centre.northing + _BOX_METRES,
    }
    codes: set[str | None] = {place.police_force}
    for pfa, east, north in conn.execute(_POSTCODES, box):
        if east is None or north is None:
            continue
        if within(centre, GridPoint(east, north), CRIME_SEARCH_LIMIT_METRES):
            codes.add(pfa)
    return codes


def _survey(conn: Connection, place: Place, context: TopicContext) -> tuple[Coverage, Survey]:
    empty = Survey((), ())
    if place.country not in COVERED_COUNTRIES:
        return "not-covered", empty
    codes = _touched_codes(conn, place)
    forces = {context.police_force_areas.get(code) if code else None for code in codes}
    if None in forces:
        return "unknown-code", empty
    named = sorted(force for force in forces if force is not None)
    months = tuple(
        ForceMonth(force, month, located, unlocated)
        for force, month, located, unlocated in conn.execute(
            _FORCES, {"forces": named, "left_out": list(LEFT_OUT_FORCES)}
        )
    )
    if {m.force for m in months} != set(named):
        return "force-missing", empty
    if len({m.month for m in months}) != 1:
        return "not-known", empty
    changelog = context.changelog_forces
    if changelog is None or changelog.month != months[0].month:
        return "not-known", empty
    if changelog.forces & set(named):
        return "not-known", empty
    return "covered", Survey(tuple(sorted(months, key=lambda m: m.force)), ())


def coverage(conn: Connection, place: Place, context: TopicContext) -> Coverage:
    return _survey(conn, place, context)[0]


def _crimes(conn: Connection, place: Place) -> tuple[Any, ...]:
    point = {"e": place.point.easting, "n": place.point.northing}
    centre = conn.execute(_CENTRE, point).fetchone()
    if centre is None or centre[0] is None or centre[1] is None:
        raise InvalidAreaDataError("the postcode's point could not be converted")
    longitude, latitude = Decimal(centre[0]), Decimal(centre[1])
    box = {
        "west": longitude - _LONGITUDE_MARGIN,
        "east": longitude + _LONGITUDE_MARGIN,
        "south": latitude - _LATITUDE_MARGIN,
        "north": latitude + _LATITUDE_MARGIN,
        "left_out": list(LEFT_OUT_FORCES),
    }
    return tuple(conn.execute(_CRIMES, box).fetchall())


def fetch(conn: Connection, place: Place, context: TopicContext) -> list[Any]:
    found, survey = _survey(conn, place, context)
    if found != "covered":
        return []
    return [Survey(survey.forces, _crimes(conn, place))]


def read(conn: Connection, place: Place, context: TopicContext) -> tuple[Coverage, list[Any]]:
    found, survey = _survey(conn, place, context)
    if found != "covered":
        return found, []
    return found, [Survey(survey.forces, _crimes(conn, place))]


def area_name(place: Place, rows: Sequence[Any]) -> str | None:
    return None


def _one(rows: Sequence[Any]) -> Survey:
    if len(rows) != 1 or not isinstance(rows[0], Survey):
        raise InvalidAreaDataError("the crime topic read no survey")
    return rows[0]


def _zeroed(longitude: Decimal | None, latitude: Decimal | None) -> bool:
    # The same rule as `_FORCES`'s usable location: change both together.
    return longitude == 0 and latitude == 0


def crime_points(place: Place, survey: Survey) -> list[CrimePoint]:
    """The crimes inside the mile, by category id. Zeroed or unplaced crimes are never counted."""
    points = []
    for crime_type, longitude, latitude, east, north in survey.crimes:
        if longitude is None or latitude is None or east is None or north is None:
            continue
        if _zeroed(longitude, latitude):
            continue
        point = GridPoint(east, north)
        if within(place.point, point, CRIME_SEARCH_LIMIT_METRES):
            points.append(CrimePoint(CATEGORY_IDS.get(crime_type, crime_type), point))
    return points


def _force_entries(survey: Survey) -> list[dict[str, Any]]:
    return [
        {
            "force": month.force,
            "crimesWithLocation": month.with_location,
            "crimesWithoutLocation": month.without_location,
            "showsUnlocatedNote": shows_unlocated_note(
                unlocated_share(month.with_location, month.without_location)
            ),
        }
        for month in survey.forces
    ]


def shows_note(rows: Sequence[Any]) -> bool:
    """DA-42: whether any touched force's share without a location is 1% or more."""
    if len(rows) != 1 or not isinstance(rows[0], Survey):
        return False
    return any(entry["showsUnlocatedNote"] for entry in _force_entries(rows[0]))


def entries(rows: Sequence[Any], place: Place, edition: Edition) -> list[Entry]:
    survey = _one(rows)
    if edition.publisher_date is None:
        raise InvalidAreaDataError("the crime edition has no month")
    month = edition.publisher_date.strftime("%Y-%m")
    if any(force.month != month for force in survey.forces):
        raise InvalidAreaDataError("the forces' month is not the edition's month")
    counts = crime_counts(crime_points(place, survey))
    if not counts:
        return []
    value = {
        "month": month,
        "counts": [{"category": c.category, "count": c.count} for c in counts],
        "forces": _force_entries(survey),
    }
    return [Entry(value=value, label_suffix=month)]
