"""R9: the sample postcodes' data, written as live editions through the pipeline's own run and
switch, so the database path can be compared with the sample path.

Every input here is read from the sample files (`postcode-area.json`, `area-result.json`'s source
store), never typed a second time: the council tax bands, the deprivation rank, the crime counts,
the flood counts and the rest come from the sample's own records. What the sample does not hold
(a connectivity score, the crime points that make the counts) is made here, and says so.

Rule 2: no calculated figure is typed. The crime points are placed by the arithmetic in
`CRIME_OFFSETS`; each distance is worked out by `vestagraph_area.straight_line_metres` and checked
in `seed_all`, never typed as an expected value.

The read package never imports the pipeline in its source (import-linter); only its tests do.
"""

from __future__ import annotations

import io
import zipfile
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any

from area_read_topics_support import (
    Conn,
    load_changelog,
    load_source,
    longitude_latitude,
)
from onspd_support import MAIN_MEMBER, NAMES_MEMBER, FileAdapter
from vestagraph_area.crime import CRIME_SEARCH_LIMIT_METRES
from vestagraph_area.grid import GridPoint, straight_line_metres, within
from vestagraph_area_read.sample_store import SampleAreaStore
from vestagraph_area_read.topics.crime import CATEGORY_IDS
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import load_register
from vestagraph_pipeline.run import run_source
from vestagraph_pipeline.sources import (
    ea_flood_risk_postcode,
    mhclg_council_tax,
    ons_affordability,
    police_uk_crime,
)

from area_read_topics_support import NOW, REGISTER_FILE  # isort: skip

NB1 = "NB1 4XY"
NB7 = "NB7 1RR"
POSTCODES = (NB1, NB7)

# Where each sample postcode sits in the synthetic directory (British National Grid metres). The
# two are about 28 km apart, so neither one's crimes are near the other.
NB1_POINT = GridPoint(400_000, 300_000)  # NB1 4XY's own row in the pipeline's synthetic sample
NB7_POINT = GridPoint(420_000, 320_000)

# A second council for NB7 1RR. The sample gives it no code (its header `council` is null), so
# the directory needs one of its own; the sample's NB7 records name "Fellshire Council".
NB7_COUNCIL = "E06999002"
NB7_LSOA = "E01999031"
CRIME_MONTH = "2026-08"  # the newest month in the sample's crime records (both postcodes)

# Crime points: each is an offset (east, north) from its postcode, and the distance is the
# hypotenuse of a whole-number right triangle, so it is exact:
#   (300, 400)    3-4-5 times 100    = 500 m
#   (-600, 800)   3-4-5 times 200    = 1,000 m
#   (500, 1200)   5-12-13 times 100  = 1,300 m
#   (900, -1200)  3-4-5 times 300    = 1,500 m
# All four are inside the mile (1,609.344 m). The fifth is outside it, and must never be counted:
#   (1200, 1200)  1200 times root 2  = 1,697.06 m, which `straight_line_metres` rounds to 1,697 m.
CRIME_OFFSETS: tuple[tuple[int, int], ...] = ((300, 400), (-600, 800), (500, 1200), (900, -1200))
OUTSIDE_OFFSET = (1200, 1200)
# The distances the arithmetic above gives, one per offset; `seed_all` checks the code agrees.
WORKED_METRES = (500, 1000, 1300, 1500)
OUTSIDE_METRES = 1697

# Both postcodes are in the Metropolitan Police area: a real code, because the read path maps a
# police force area code to police.uk's id with `police-force-areas.json`, which has no synthetic
# codes. The crime rows below are that force's.
POLICE_FORCE_AREA = "E23000001"
POLICE_FORCE = "metropolitan"

ONSPD_HEADER = "pcds,dointr,doterm,oseast1m,osnrth1m,osgrdind,ctry,oslaua,lsoa01,lsoa11,lsoa21,pfa"


@dataclass(frozen=True, slots=True)
class SampleInputs:
    """What the sample files hold for the two found postcodes, by topic."""

    records: dict[str, dict[str, dict[str, Any]]]  # postcode -> topic -> first record
    crime: dict[str, list[dict[str, Any]]]  # postcode -> every crime record
    council_rent_to_value: str
    council_rent_to_period: str


def read_sample_inputs(store: SampleAreaStore) -> SampleInputs:
    records: dict[str, dict[str, dict[str, Any]]] = {}
    crime: dict[str, list[dict[str, Any]]] = {}
    for postcode in POSTCODES:
        found = store.data.raw_records[postcode]
        records[postcode] = {}
        for record in found:
            records[postcode].setdefault(record["topic"], record)
        crime[postcode] = [r for r in found if r["topic"] == "crime"]
    answer = store.check(NB1)
    rent = answer.result["councilRent"]["values"]  # type: ignore[union-attr]
    return SampleInputs(records, crime, rent["toValue"], rent["toPeriod"])


def _point_of(postcode: str) -> GridPoint:
    return NB1_POINT if postcode == NB1 else NB7_POINT


def _directory_archive() -> bytes:
    """A synthetic ONSPD archive with NB1 4XY (the pipeline's own sample row) and NB7 1RR, and the
    council names file naming both councils as the sample's records spell them."""
    nb1 = (
        f"{NB1},198001,,{NB1_POINT.easting},{NB1_POINT.northing},1,E92000001,E06999001,"
        f"E01999001,E01999011,E01999021,{POLICE_FORCE_AREA}"
    )
    nb7 = (
        f"{NB7},198001,,{NB7_POINT.easting},{NB7_POINT.northing},1,E92000001,{NB7_COUNCIL},"
        f"E01999002,E01999012,{NB7_LSOA},{POLICE_FORCE_AREA}"
    )
    csv = "\n".join([ONSPD_HEADER, nb1, nb7]) + "\n"
    names = "LAD25CD,LAD25NM,LAD25NMW\n" + "".join(
        f"{code},{name},\n"
        for code, name in (
            ("E06999001", "Northbridge (synthetic)"),
            (NB7_COUNCIL, "Fellshire Council (synthetic)"),
        )
    )
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr(MAIN_MEMBER, csv)
        archive.writestr(NAMES_MEMBER, names)
    return buffer.getvalue()


class _Directory(FileAdapter):
    def fetch(self, dest: Path) -> None:
        dest.write_bytes(_directory_archive())


def _load_directory(conn: Conn, tmp_path: Path) -> None:
    source = load_register(REGISTER_FILE)["ons-postcode-directory"]
    adapter = _Directory("https://example.invalid/onspd.csv")
    outcome = run_source(conn, LocalRawStore(tmp_path / "raw" / "onspd"), source, adapter, NOW)
    assert outcome == "live"


def _crime_rows(conn: Conn, inputs: SampleInputs) -> list[tuple[Any, ...]]:
    """One police.uk row per crime the sample counts for the newest month, at the worked points,
    plus one row outside the mile for each postcode (which must not be counted)."""
    names = {ids: name for name, ids in CATEGORY_IDS.items()}
    rows: list[tuple[Any, ...]] = []
    for postcode in POSTCODES:
        centre = _point_of(postcode)
        record = next(r for r in inputs.crime[postcode] if r["value"]["month"] == CRIME_MONTH)
        index = 0
        for entry in record["value"]["counts"]:
            for _ in range(entry["count"]):
                east, north = CRIME_OFFSETS[index % len(CRIME_OFFSETS)]
                index += 1
                rows.append(_crime_row(conn, names[entry["category"]], centre, east, north))
        east, north = OUTSIDE_OFFSET
        rows.append(_crime_row(conn, "Burglary", centre, east, north))
    return rows


def _crime_row(
    conn: Conn, crime_type: str, centre: GridPoint, east: int, north: int
) -> tuple[Any, ...]:
    longitude, latitude = longitude_latitude(
        conn, GridPoint(centre.easting + east, centre.northing + north)
    )
    return (POLICE_FORCE, CRIME_MONTH, crime_type, longitude, latitude)


def _check_worked_distances() -> None:
    """The offsets' arithmetic is right, as the package's own rounding sees it."""
    centre = GridPoint(0, 0)
    got = tuple(straight_line_metres(centre, GridPoint(e, n)) for e, n in CRIME_OFFSETS)
    assert got == WORKED_METRES
    assert all(within(centre, GridPoint(e, n), CRIME_SEARCH_LIMIT_METRES) for e, n in CRIME_OFFSETS)
    outside = GridPoint(*OUTSIDE_OFFSET)
    assert straight_line_metres(centre, outside) == OUTSIDE_METRES
    assert not within(centre, outside, CRIME_SEARCH_LIMIT_METRES)


def _flood_row(record: dict[str, Any] | None, postcode: str) -> tuple[Any, ...]:
    """The flood file's row for the sample's counts: the sample names each count by its band and
    property type ("Medium (to confirm from the download)", "residential (...)"), and the file has
    one column for each pair. The register's Table Schema requires every count column, so a pair the
    sample does not list is written 0 (the real file writes 0 for a band with no property). The
    postcode's totals (`cntpc`, `tot_cnt_*`) are never read, so they are written 0 too."""
    cells: dict[str, str] = {}
    if record is not None:
        for count in record["value"]["counts"]:
            band = count["category"].split(" (")[0].lower().replace(" ", "")
            kind = {"residential": "res", "non-residential": "nrp"}[
                count["propertyType"].split(" (")[0]
            ]
            cells[f"{kind}_cnt_{band}"] = str(count["properties"])
    columns = ea_flood_risk_postcode.COUNT_COLUMNS
    return (postcode, *(cells.pop(column, "0") for column in columns))


def seed_all(conn: Conn, tmp_path: Path, store: SampleAreaStore) -> None:
    """Load every source as a live edition, written from the sample's own records."""
    _check_worked_distances()
    inputs = read_sample_inputs(store)
    nb1, nb7 = inputs.records[NB1], inputs.records[NB7]
    _load_directory(conn, tmp_path)

    load_source(
        conn, tmp_path, "police-uk-crime", police_uk_crime.COLUMNS, _crime_rows(conn, inputs),
        police_uk_crime.COLUMN_TYPES, date(2026, 8, 1),
    )  # fmt: skip
    # The changelog's one named force ("force-a") is not the Metropolitan Police, so crime reads.
    load_changelog(conn, tmp_path, heading="August 2026")

    tax_rows = []
    for code, record in (("E06999001", nb1["council-tax"]), (NB7_COUNCIL, nb7["council-tax"])):
        charges = [band["annualCharge"] for band in record["value"]["bands"]]
        tax_rows.append(
            (
                "E9991",
                code,
                record["value"]["authorityName"],
                *charges,
                None,
                record["value"]["taxYear"],
            )
        )
    load_source(
        conn, tmp_path, "mhclg-council-tax",
        mhclg_council_tax.TABLE_COLUMNS, tax_rows,
        dict(mhclg_council_tax.COLUMN_TYPES), date(2026, 3, 25),
    )  # fmt: skip

    ratio = nb1["affordability"]["value"]
    load_source(
        conn, tmp_path, "ons-affordability", ons_affordability.COLUMNS,
        [
            ("E12999001", "North", "E06999001", ratio["areaName"], str(ratio["year"]),
             ratio["ratio"]),
            # The sample's NB7 1RR has "no ratio for this area": its council is listed, unmeasured.
            ("E12999001", "North", NB7_COUNCIL, nb7["affordability"]["level"]["areaName"],
             str(ratio["year"]), None),
        ],
        dict(ons_affordability.COLUMN_TYPES),
    )  # fmt: skip

    load_source(
        conn, tmp_path, "ons-private-rents",
        ("time_period", "area_code", "area_name", "region_or_country_name", "rental_price"),
        [
            (inputs.council_rent_to_period, "E06999001", nb1["council-rent"]["level"]["areaName"],
             "North", inputs.council_rent_to_value),
            (inputs.council_rent_to_period, NB7_COUNCIL, nb7["council-rent"]["level"]["areaName"],
             "North", None),
        ],
        {"rental_price": "numeric"}, date(2026, 11, 18),
    )  # fmt: skip

    # The sample holds a decile for connectivity, the real file a score: the score is made here
    # (the sample has none) and the difference is asserted in the test. The sample's NB7 1RR
    # lookup failed, so its neighbourhood is listed twice: a source that holds one neighbourhood
    # more than once is not known (a broken edition), which is `source-failed`.
    period = nb1["transport-connectivity"]["value"]["edition"]
    load_source(
        conn, tmp_path, "dft-connectivity",
        ("lsoa21_code", "overall_public_transport", "time_period", "version_date"),
        [
            ("E01999021", "61.07", period, "2025-08-21"),
            (NB7_LSOA, "50.00", period, "2025-08-21"),
            (NB7_LSOA, "50.00", period, "2025-08-21"),
        ],
        {"overall_public_transport": "numeric"},
    )  # fmt: skip

    flood_columns = tuple(ours for _, ours in ea_flood_risk_postcode.COLUMNS)
    load_source(
        conn, tmp_path, "ea-flood-risk-postcode", flood_columns,
        [
            _flood_row(nb1["flood-risk-postcode"], NB1),
            # The sample's NB7 1RR flood lookup failed: the postcode is listed twice, which is a
            # broken edition, so `source-failed`.
            _flood_row(None, NB7),
            _flood_row(None, NB7),
        ],
        dict(ea_flood_risk_postcode.COLUMN_TYPES),
    )  # fmt: skip

    _load_deprivation(conn, tmp_path, nb1["deprivation-rank"], nb7["deprivation-rank"])


def _load_deprivation(conn: Conn, tmp_path: Path, nb1: dict[str, Any], nb7: dict[str, Any]) -> None:
    """The ranked list has to hold ranks 1 to N once each (the read path checks it), and the
    sample's `ofAreas` is N, so the list is that long: the two sample neighbourhoods at their own
    ranks and filler neighbourhoods at every other rank. The filler's decile is its rank's tenth
    of N, written only so the column is not empty; no read ever returns it."""
    total = nb1["value"]["ofAreas"]
    assert nb7["value"]["ofAreas"] == total
    own = {
        nb1["value"]["rank"]: ("E01999021", nb1["level"]["areaName"], nb1["value"]["decile"]),
        nb7["value"]["rank"]: (NB7_LSOA, nb7["level"]["areaName"], nb7["value"]["decile"]),
    }
    rows = []
    for rank in range(1, total + 1):
        code, name, decile = own.get(
            rank, (f"E019{rank:05d}", f"Filler {rank}", 1 + (rank - 1) * 10 // total)
        )
        rows.append((code, name, "E06999001", "Northbridge", str(rank), str(decile)))
    load_source(
        conn, tmp_path, "indices-of-deprivation-2025",
        ("lsoa_code", "lsoa_name", "council_code", "council_name", "imd_rank", "imd_decile"),
        rows, {"imd_rank": "integer", "imd_decile": "integer"},
    )  # fmt: skip
