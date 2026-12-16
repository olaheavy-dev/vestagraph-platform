"""Every read query R6 adds uses an index (R6 review I2; design: "The pipeline creates the indexes
each edition table needs when it loads it"). The indexes are the ones each adapter declares
(`INDEX_COLUMNS`), created with every edition. With sequential scans switched off, a query that
has no usable index still plans a "Seq Scan", so each test fails if its index is dropped or a cast
stops the index being used. (psycopg puts the values into the statement for EXPLAIN, so these prove
the plan, not the wire format.)"""

from __future__ import annotations

from collections.abc import Mapping
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest
from area_read_topics_support import (
    Conn,
    load_osm,
    load_places,
    load_source,
    osm_row,
    park_row,
    school_row,
    stop_row,
)
from vestagraph_area_read.topics import (
    affordability,
    amenity,
    council_rent,
    council_tax,
    crime,
    deprivation_rank,
    flood_risk_postcode,
    school,
    transport_connectivity,
    transport_stop,
)
from vestagraph_pipeline.sources import (
    ea_flood_risk_postcode,
    mhclg_council_tax,
    ons_affordability,
    police_uk_crime,
)


def _plan(conn: Conn, query: str, params: Any) -> str:
    conn.execute("SET enable_seqscan = off")
    try:
        return "\n".join(str(row[0]) for row in conn.execute("EXPLAIN " + query, params))
    finally:
        conn.execute("RESET enable_seqscan")


def _uses_index(plan: str) -> bool:
    return "Seq Scan" not in plan and "Index" in plan


def test_crime_postcode_box_uses_index(loaded: Conn) -> None:
    box = {"west": 398_390, "east": 401_610, "south": 298_390, "north": 301_610}
    assert _uses_index(_plan(loaded, crime._POSTCODES, box))


def _load_crime(conn: Conn, tmp_path: Path) -> None:
    rows = [("force-a", "2026-10", "Burglary", "-1.80000000", "52.50000000")]
    load_source(
        conn,
        tmp_path,
        "police-uk-crime",
        police_uk_crime.COLUMNS,
        rows,
        police_uk_crime.COLUMN_TYPES,
        date(2026, 10, 1),
    )


def test_crime_force_counts_use_index(conn: Conn, tmp_path: Path) -> None:
    _load_crime(conn, tmp_path)
    params = {"forces": ["force-a"], "left_out": list(crime.LEFT_OUT_FORCES)}
    assert _uses_index(_plan(conn, crime._FORCES, params))


def test_crime_box_uses_index(conn: Conn, tmp_path: Path) -> None:
    _load_crime(conn, tmp_path)
    params = {
        "west": Decimal("-1.85"),
        "east": Decimal("-1.75"),
        "south": Decimal("52.47"),
        "north": Decimal("52.53"),
        "left_out": list(crime.LEFT_OUT_FORCES),
    }
    assert _uses_index(_plan(conn, crime._CRIMES, params))


_KEYED: Mapping[str, tuple[Any, ...]] = {
    "deprivation": (
        "indices-of-deprivation-2025",
        ("lsoa_code", "lsoa_name", "imd_rank", "imd_decile"),
        {"imd_rank": "integer", "imd_decile": "integer"},
        [("E01999021", "Northbridge Central 003", "1", "1")],
        deprivation_rank,
        "E01999021",
    ),
    "connectivity": (
        "dft-connectivity",
        ("lsoa21_code", "overall_public_transport", "time_period"),
        {"overall_public_transport": "numeric"},
        [("E01999021", "50", "Q4")],
        transport_connectivity,
        "E01999021",
    ),
    "council-tax": (
        "mhclg-council-tax",
        mhclg_council_tax.TABLE_COLUMNS,
        dict(mhclg_council_tax.COLUMN_TYPES),
        [("E1", "E06999001", "N", *(["1.00"] * 8), None, "2026-27")],
        council_tax,
        "E06999001",
    ),
    "affordability": (
        "ons-affordability",
        ons_affordability.COLUMNS,
        dict(ons_affordability.COLUMN_TYPES),
        [("E1", "N", "E06999001", "N", "2025", "8.00")],
        affordability,
        "E06999001",
    ),
    "council-rent": (
        "ons-private-rents",
        ("time_period", "area_code", "area_name", "rental_price"),
        {"rental_price": "numeric"},
        [("2026-10", "E06999001", "N", "900")],
        council_rent,
        "E06999001",
    ),
    "flood": (
        "ea-flood-risk-postcode",
        tuple(ours for _, ours in ea_flood_risk_postcode.COLUMNS),
        dict(ea_flood_risk_postcode.COLUMN_TYPES),
        [("NB1 4XY", *(["0"] * (len(ea_flood_risk_postcode.COLUMNS) - 1)))],
        flood_risk_postcode,
        "NB1 4XY",
    ),
}


@pytest.mark.parametrize("name", list(_KEYED))
def test_keyed_topic_queries_use_index(name: str, conn: Conn, tmp_path: Path) -> None:
    source, columns, types, rows, module, key = _KEYED[name]
    load_source(conn, tmp_path, source, columns, rows, types)
    queries = [module._ROWS] + ([module._KNOWN] if hasattr(module, "_KNOWN") else [])
    for query in queries:
        assert _uses_index(_plan(conn, query, (key,))), query


@pytest.mark.parametrize(
    ("source_id", "query", "row"),
    [
        ("naptan-stops", transport_stop._STOPS, stop_row("490000001A", 120, 0)),
        ("dfe-schools", school._SCHOOLS, school_row("900001", 0, -450)),
    ],
)
def test_place_topic_box_uses_index(
    conn: Conn, tmp_path: Path, source_id: str, query: str, row: tuple[Any, ...]
) -> None:
    """6C: the stops and schools are selected by a box on easting and northing, which the
    loaders' `easting` index serves (the box is bound as whole metres, so no cast stops it)."""
    load_places(conn, tmp_path, source_id, [row])
    box = {"west": 395_000, "east": 405_000, "south": 295_000, "north": 305_000}
    assert _uses_index(_plan(conn, query, box))


def test_amenity_box_uses_index_for_points_and_parks(conn: Conn, tmp_path: Path) -> None:
    """7C: both halves of the amenity query use the 7L loader's indexes: points by the box on
    `easting`, parks by their bounding box (`min_easting` .. `max_northing`). Neither half plans
    a sequential scan."""
    load_osm(conn, tmp_path, [osm_row("node/1", "shop", 120, 0), park_row("way/1", 0, 0, 50, 50)])
    box = {"west": 395_000, "east": 405_000, "south": 295_000, "north": 305_000}
    plan = _plan(conn, amenity._PLACES, box)
    assert _uses_index(plan)
    assert plan.count("Index") >= 2
