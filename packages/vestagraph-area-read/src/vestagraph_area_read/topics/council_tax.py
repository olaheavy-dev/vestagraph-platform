"""Council tax charges by band: MHCLG's council tax levels, Table 9 (`council-tax`).

Join: ONSPD's `OSLAUA` against the file's `ONS Code`. Which year's council codes the file uses is
not confirmed (B2-8 found no code year in the columns read), so a council code the edition does not
hold is an unknown code: `source-failed` and one count, never "no record" (design, "Joining each
topic to the postcode"). Coverage: England. A held code with no band charge is
`no-record-in-source`.

Value: the authority's name, the tax year and each band's charge in pounds, exactly as published
(`[x]` and `[z]` were stored as no value and are left out, never zero). The tax year (`2026-27`)
is the one the adapter read from the publisher's own file and stored with every row (R6c, FE-110),
never worked out from a date (rule 1). A row with no year is corrupt data (the register makes
the field required): the topic fails, and never leaves the year out (rule 7). The record's
source date is the publication date.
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
    code_known,
    published_decimal,
    read_with,
)

RECORD_TOPIC = "council-tax"
SOURCE_ID = "mhclg-council-tax"
JOIN = "OSLAUA"

_BANDS = ("A", "B", "C", "D", "E", "F", "G", "H")
_KNOWN = "SELECT 1 FROM area.mhclg_council_tax_current WHERE ons_code = %s LIMIT 1"
_ROWS = (
    "SELECT authority, tax_year, band_a, band_b, band_c, band_d, band_e, band_f, band_g, band_h "
    "FROM area.mhclg_council_tax_current WHERE ons_code = %s"
)


def coverage(conn: Connection, place: Place, context: TopicContext) -> Coverage:
    if place.country != ENGLAND:
        return "not-covered"
    return "covered" if code_known(conn, _KNOWN, place.council) else "unknown-code"


def fetch(conn: Connection, place: Place, context: TopicContext) -> list[Any]:
    return list(conn.execute(_ROWS, (place.council,)).fetchall())


def read(conn: Connection, place: Place, context: TopicContext) -> tuple[Coverage, list[Any]]:
    return read_with(coverage, fetch, conn, place, context)


def area_name(place: Place, rows: Sequence[Any]) -> str | None:
    names = {row[0] for row in rows if row[0]}
    return names.pop() if len(names) == 1 else place.council


def entries(rows: Sequence[Any], place: Place, edition: Edition) -> list[Entry]:
    if len(rows) != 1:
        raise InvalidAreaDataError("the edition holds the council more than once")
    authority, tax_year, *charges = rows[0]
    bands = [
        {"band": band, "annualCharge": published_decimal(charge)}
        for band, charge in zip(_BANDS, charges, strict=True)
        if charge is not None
    ]
    if not bands:
        return []
    if not authority:
        raise InvalidAreaDataError("the edition names no authority")
    if not tax_year:
        raise InvalidAreaDataError("the edition holds no tax year for the council")
    value: dict[str, Any] = {"authorityName": authority, "taxYear": tax_year, "bands": bands}
    return [Entry(value=value, label_suffix=authority, source_record_id=place.council)]
