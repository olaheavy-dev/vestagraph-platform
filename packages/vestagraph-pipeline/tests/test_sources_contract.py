"""Contract tests: each adapter against the publisher's real, current file (B2-7c, #525).

The adapters' other tests use synthetic samples, so they cannot notice a publisher renaming a
column, moving a sheet or changing a marker. These download the real file, run the adapter's own
`tidy` and read every row. A format change fails here, naming its source.

Marked `live` (decision 0029): `make test` and CI never run them. The workflow
`.github/workflows/contract-tests.yml` runs the small set nightly and the big set weekly (founder,
11 Dec 2026: "Small nightly, big weekly (Recommended)"), selected by test name:
`pytest -m live -k contract_small` or `-k contract_big`. By hand, run one set at a time: the big
set downloads several GB.

Not here: the R2 raw store (it needs a key; `test_pipeline_raw_store_r2_contract.py`). The
postcode directory is in the big set: its adapter finds the newest edition from the ONS Open
Geography Portal's listing, so this also notices a change to that listing (#537).
"""

from datetime import UTC, datetime
from pathlib import Path

import pytest
from vestagraph_pipeline.column_types import check_value
from vestagraph_pipeline.run import Adapter
from vestagraph_pipeline.sources import (
    dfe_schools,
    dft_connectivity,
    ea_flood_risk_postcode,
    iod_2025,
    mhclg_council_tax,
    naptan_stops,
    ons_affordability,
    ons_postcode_directory,
    ons_private_rents,
    police_uk_changelog,
    police_uk_crime,
)

pytestmark = pytest.mark.live

# Each under 70 MB on 11 Dec 2026.
SMALL: dict[str, Adapter] = {
    ea_flood_risk_postcode.SOURCE_ID: ea_flood_risk_postcode.ADAPTER,
    iod_2025.SOURCE_ID: iod_2025.ADAPTER,
    mhclg_council_tax.SOURCE_ID: mhclg_council_tax.ADAPTER,
    ons_affordability.SOURCE_ID: ons_affordability.ADAPTER,
    ons_private_rents.SOURCE_ID: ons_private_rents.ADAPTER,
    dft_connectivity.SOURCE_ID: dft_connectivity.ADAPTER,
    dfe_schools.SOURCE_ID: dfe_schools.ADAPTER,
}
# Several GB (the postcode directory's zip is 254 MB, its CSV 1.5 GB).
BIG: dict[str, Adapter] = {
    ons_postcode_directory.SOURCE_ID: ons_postcode_directory.ADAPTER,
    police_uk_crime.SOURCE_ID: police_uk_crime.ADAPTER,
    # 579 MB of XML on 14 Dec 2026.
    naptan_stops.SOURCE_ID: naptan_stops.ADAPTER,
}


def _fetch_and_tidy(adapter: Adapter, tmp_path: Path) -> tuple[int, int]:
    """Download the real file, tidy it and read every row; return (columns, rows)."""
    raw = tmp_path / "raw"
    adapter.fetch(raw)
    tidied = adapter.tidy(raw)
    rows = 0
    for row in tidied.rows:
        # A row that does not fit the declared columns is a format change too.
        if len(row) != len(tidied.columns):
            pytest.fail(f"row {rows + 1}: {len(row)} cells, {len(tidied.columns)} columns")
        for name, kind in tidied.column_types.items():
            value = row[tidied.columns.index(name)]
            # The database would refuse it as an unnamed load error; name the place, not the value.
            # `pytest.fail` prints only the message; an `assert` would show both sides of the call.
            if value is not None and not check_value(kind, value):
                pytest.fail(f"row {rows + 1}, column {name}: does not fit {kind}")
        rows += 1
    return len(tidied.columns), rows


@pytest.mark.parametrize("source", sorted(SMALL))
def test_contract_small_source_tidies(source: str, tmp_path: Path) -> None:
    columns, rows = _fetch_and_tidy(SMALL[source], tmp_path)

    assert columns > 0
    assert rows > 0


def test_contract_small_police_changelog_tidies(tmp_path: Path) -> None:
    """The changelog page (177 KB on 11 Dec 2026, DA-43). A layout change, an unknown force name
    or an entry the parser does not recognise raises `TidyError` here, so it is flagged before
    crime reads "Not known right now" in production. Unlike the files above, a quiet month names
    no force, so no rows is a valid answer: only the shape is asserted."""
    columns, _ = _fetch_and_tidy(police_uk_changelog.ADAPTER, tmp_path)

    assert columns == len(police_uk_changelog.COLUMNS)

    # A page that stops updating, or a newest heading that is misread, would turn crime dark
    # through the month mismatch: the newest month must be within about 3 months of today.
    raw = tmp_path / "raw"
    published = police_uk_changelog.ADAPTER.tidy(raw).publisher_date
    assert published is not None
    assert (datetime.now(UTC).date() - published).days < 120


@pytest.mark.parametrize("source", sorted(BIG))
def test_contract_big_source_tidies(source: str, tmp_path: Path) -> None:
    columns, rows = _fetch_and_tidy(BIG[source], tmp_path)

    assert columns > 0
    assert rows > 0
