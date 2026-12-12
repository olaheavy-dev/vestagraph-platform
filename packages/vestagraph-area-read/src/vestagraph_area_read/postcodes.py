"""Our own postcode lookup over the ONS Postcode Directory (decision 0061, DA-06; plan Task 7).

Lives in the read package (moved from the pipeline in batch 3, R5): it imports only the standard
library and psycopg, never the API, the generator or the pipeline.

Facts about the directory are from the ONSPD User Guide, February 2025, as the real-data design
records them (docs/superpowers/specs/2026-12-08-area-check-real-data-design.md, "Postcode
lookup"); re-read the guide for each edition loaded:
- a postcode is retired when `DOTERM` is set and not older than `DOINTR`;
- `CTRY` `L93000001` is the Channel Islands and `M83000003` the Isle of Man (the guide's field
  table, `CTRY` row: "L93000001 = Channel Islands; M83000003 = Isle of Man"; read again on
  12 Dec 2026, R5b). The place is named only from these two codes, never guessed (rule 7);
- `OSGRDIND` 9 is "no grid reference available" and 6 is the postcode sector mean, so neither
  has a usable point.

Privacy: the postcode never reaches a log, an exception message, `__cause__` or `__context__`.
Nothing here logs. The value is bound as text against `PCDS` with no cast or function. A
database error is caught, a flag is set, and the fixed-message `PostcodeLookupFailed` is raised
after the `except` block, so the original (whose message can repeat the value) is kept nowhere.
"""

import re
from dataclasses import dataclass
from typing import Any, Literal

import psycopg

Outcome = Literal[
    "found",
    "retired",
    "unknown",
    "not-a-postcode",
    "not-covered-nation",
    "not-covered-ni",
    "not-covered-crown-dependency",
    "no-location",
]
Nation = Literal["wales", "scotland", "northern-ireland", "crown-dependency"]
CrownPlace = Literal["channel-islands", "isle-of-man"]

# FE-90's pattern: GOV.UK's "UKPostCodeType" ("UK Post-code, corresponding to BS7666") in "Bulk
# data transfer for sponsors: XML schema" (page updated 3 July 2025,
# https://www.gov.uk/government/publications/bulk-data-transfer-for-sponsors-xml-schema), file
# XML_schema/BulkDataCommon-v2.1.xsd; the same rule as frontend/src/lib/postcode.ts, in upper case.
# The second letter of an outward code is A to H or J to Y; GIR 0AA is allowed on its own.
_COMPLETE = re.compile(
    r"(GIR 0AA|([A-Z][0-9]{1,2}|[A-Z][A-HJ-Y][0-9]{1,2}|[A-Z][0-9][A-Z]|[A-Z][A-HJ-Y][0-9]?[A-Z])"
    r" [0-9][A-Z]{2})"
)
_WHITE_SPACE = re.compile(r"\s+")
# Northern Ireland rows are never loaded (their own licence), so the prefix decides.
_NORTHERN_IRELAND = re.compile(r"BT[0-9]")

_ENGLAND = "E92000001"
_NATIONS: dict[str, Nation] = {
    "W92000004": "wales",
    "S92000003": "scotland",
    "L93000001": "crown-dependency",
    "M83000003": "crown-dependency",
}
_CROWN_PLACES: dict[str, CrownPlace] = {
    "L93000001": "channel-islands",
    "M83000003": "isle-of-man",
}
# Positional quality indicators with no usable point (OSGRDIND).
_NO_POINT = (6, 9)

# The only query: text bound to the text column `pcds`, no cast, no function on either side.
_QUERY = (
    "SELECT dointr, doterm, oseast1m, osnrth1m, osgrdind, ctry, oslaua, "
    "lsoa01, lsoa11, lsoa21, pfa, lad_name "
    "FROM area.ons_postcode_directory_current WHERE pcds = %s"
)


class PostcodeLookupFailed(Exception):  # noqa: N818
    """The database could not answer. The message is fixed and never holds the postcode."""


@dataclass(frozen=True)
class PostcodeResult:
    outcome: Outcome
    postcode: str | None = None
    easting: int | None = None
    northing: int | None = None
    quality: int | None = None
    council: str | None = None
    council_name: str | None = None
    lsoa01: str | None = None
    lsoa11: str | None = None
    lsoa21: str | None = None
    police_force: str | None = None
    retired_on: str | None = None
    nation: Nation | None = None
    place: CrownPlace | None = None


def normalise_postcode(text: str) -> str | None:
    """Upper-case, drop all white space, put one space before the last three characters.

    Returns `None` unless the result is a complete postcode by FE-90's official pattern.
    """
    tidy = _WHITE_SPACE.sub("", text).upper()
    if 5 <= len(tidy) <= 7:
        tidy = f"{tidy[:-3]} {tidy[-3:]}"
    return tidy if _COMPLETE.fullmatch(tidy) else None


def _year_month(value: str) -> str:
    return f"{value[:4]}-{value[4:6]}"


def lookup_postcode(conn: psycopg.Connection[Any], text: str) -> PostcodeResult:
    postcode = normalise_postcode(text)
    if postcode is None:
        return PostcodeResult("not-a-postcode")
    if _NORTHERN_IRELAND.match(postcode):
        return PostcodeResult("not-covered-ni", postcode, nation="northern-ireland")

    failed = False
    row: tuple[Any, ...] | None = None
    try:
        row = conn.execute(_QUERY, (postcode,)).fetchone()
    except psycopg.Error:
        failed = True
    if failed:
        # Raised outside the `except` block, so neither `__cause__` nor `__context__` holds the
        # original: PostgreSQL's own message can repeat the value.
        raise PostcodeLookupFailed("postcode lookup failed")
    if row is None:
        return PostcodeResult("unknown", postcode)

    (
        dointr,
        doterm,
        east,
        north,
        indicator,
        country,
        council,
        lsoa01,
        lsoa11,
        lsoa21,
        force,
        council_name,
    ) = row
    if doterm is not None and (dointr is None or doterm >= dointr):
        return PostcodeResult("retired", postcode, retired_on=_year_month(doterm))
    nation = _NATIONS.get(country)
    if nation is not None:
        # Nation before no-location (founder, 9 Dec 2026, "Nation first (Recommended)"): a Welsh,
        # Scottish or crown dependency postcode is not covered whatever its grid marker.
        outcome: Outcome = (
            "not-covered-crown-dependency" if nation == "crown-dependency" else "not-covered-nation"
        )
        return PostcodeResult(outcome, postcode, nation=nation, place=_CROWN_PLACES.get(country))
    if country != _ENGLAND:
        # The load's schema allows no other code. One here is a fault, never "unknown" (the web
        # app words that as "may be too new") and never a clean answer (rule 7).
        raise PostcodeLookupFailed("postcode lookup failed")
    quality = indicator
    if quality in _NO_POINT or east is None or north is None or quality is None:
        return PostcodeResult("no-location", postcode, quality=quality)
    return PostcodeResult(
        "found",
        postcode,
        easting=east,
        northing=north,
        quality=quality,
        council=council,
        council_name=council_name,
        lsoa01=lsoa01,
        lsoa11=lsoa11,
        lsoa21=lsoa21,
        police_force=force,
    )
