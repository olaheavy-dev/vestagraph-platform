"""Flood risk from rivers and the sea, by postcode: the Environment Agency's "Postcodes in Areas at
Risk" (`flood-risk-postcode`).

Join: ONSPD's `PCDS`, the postcode itself, bound as text (never in SQL text, a log or a message).
Coverage: England. There is no unknown code: B2-7a read the download on 9 Dec 2026 and found that
the file lists only postcodes in areas at risk, so a postcode not listed is `no-record-in-source`,
never "none at risk" (design, "Joining each topic to the postcode").

Value: the published counts of properties by likelihood category and property type, exactly as
published: residential (`RES`), non-residential (`NRP`) and unclassified (`UNC`), for the four
categories of the file's headers (adapter docstring). The file's totals are left out (each count
is already shown) and a cell with no value is left out, never zero (rule 7).
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from vestagraph_area.records import InvalidAreaDataError

from vestagraph_area_read.topics import (
    ENGLAND,
    Connection,
    Coverage,
    Edition,
    Entry,
    Place,
    TopicContext,
    read_with,
)

RECORD_TOPIC = "flood-risk-postcode"
SOURCE_ID = "ea-flood-risk-postcode"
JOIN = "PCDS"

# Which flood source the file is for: the product's name, "Risk of Flooding from Rivers and Sea".
FLOOD_SOURCE = "Rivers and sea"
# (header band, category as shown): the file's four likelihood bands, highest first.
_BANDS = (("high", "High"), ("medium", "Medium"), ("low", "Low"), ("verylow", "Very low"))
# (header prefix, property type as shown): RES, NRP and UNC as the adapter's docstring defines them.
_KINDS = (("res", "residential"), ("nrp", "non-residential"), ("unc", "unclassified"))
_COLUMNS = tuple(f"{kind}_cnt_{band}" for band, _ in _BANDS for kind, _ in _KINDS)
_ROWS = (
    f"SELECT {', '.join(_COLUMNS)} "  # noqa: S608 (fixed column names, not values)
    "FROM area.ea_flood_risk_postcode_current WHERE postcode = %s"
)


def coverage(conn: Connection, place: Place, context: TopicContext) -> Coverage:
    return "covered" if place.country == ENGLAND else "not-covered"


def fetch(conn: Connection, place: Place, context: TopicContext) -> list[Any]:
    return list(conn.execute(_ROWS, (place.postcode,)).fetchall())


def read(conn: Connection, place: Place, context: TopicContext) -> tuple[Coverage, list[Any]]:
    return read_with(coverage, fetch, conn, place, context)


def area_name(place: Place, rows: Sequence[Any]) -> str | None:
    return None


def entries(rows: Sequence[Any], place: Place, edition: Edition) -> list[Entry]:
    if len(rows) > 1:
        raise InvalidAreaDataError("the edition lists the postcode more than once")
    if not rows:
        return []
    cells = iter(rows[0])
    counts = []
    for _, category in _BANDS:
        for _, property_type in _KINDS:
            properties = next(cells)
            if properties is None:
                continue
            if isinstance(properties, bool) or not isinstance(properties, int) or properties < 0:
                raise InvalidAreaDataError("a published count is not a whole number")
            counts.append(
                {"category": category, "propertyType": property_type, "properties": properties}
            )
    if not counts:
        # A listed postcode is in an area at risk, so a row with no usable count is a broken
        # input: not known, never "not listed" (R6 review M4).
        raise InvalidAreaDataError("a listed postcode has no published count")
    return [Entry(value={"source": FLOOD_SOURCE, "counts": counts})]
