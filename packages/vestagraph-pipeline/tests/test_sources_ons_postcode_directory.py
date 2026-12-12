"""The ONSPD adapter against the November 2026 edition (ticket #537).

What the publisher's files looked like, read on 11 Dec 2026 from the ONS Open Geography Portal
(geoportal.statistics.gov.uk) and the edition's own User Guide:

* the portal lists each edition as an item (`ONSPD_NOV_2026.zip`, owner `ONSGeography_data`, tag
  `PRD_ONSPD`, type "CSV Collection"); the item's `/data` address redirects to the zip;
* the zip holds `Data/ONSPD_NOV_2026_UK.csv`, the same rows as `Data/ONSPD_NOV_2026_UK.txt`, the
  same rows split by postcode area in `Data/multi_csv/ONSPD_NOV_2026_UK_<AREA>.csv`, name lookups
  in `Documents/` and the User Guide in `User Guide/`;
* the CSV header is lower case and names the geography's year in some code columns (`ctry26cd`,
  `lad26cd`, `pfa23cd`: the police force areas are 2023);
  the grid columns are `east1m`, `north1m` and `gridind`.

The CSV lines below are made up (`NB` is an unused postcode area); only the shape is real.
"""

import json
import zipfile
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from onspd_support import archive_of, write_archive
from vestagraph_pipeline.run import FetchError, TidyError
from vestagraph_pipeline.sources import ons_postcode_directory as module
from vestagraph_pipeline.sources.ons_postcode_directory import (
    ADAPTER,
    SOURCE_ID,
    OnsPostcodeDirectory,
    newest_download_from_listing,
    newest_onspd_download,
)

OWNER = "ONSGeography_data"
ID_NOV = "c30935856807445cb57da840abf54b29"
ID_AUG = "9e5a92a3cfb14dc7ad43d6ea7a7b8c7f"
ID_FEB = "3080229224424c9cb53c0b48f5a64d27"


def _item(name: str, item_id: str, **over: Any) -> dict[str, Any]:
    item = {
        "id": item_id,
        "owner": OWNER,
        "type": "CSV Collection",
        "name": name,
        "tags": ["Postcode Products", "PRD_ONSPD"],
    }
    item.update(over)
    return item


def _listing(*items: dict[str, Any]) -> str:
    return json.dumps({"total": len(items), "results": list(items)})


def test_newest_download_from_listing_picks_latest_edition_not_first_listed() -> None:
    text = _listing(
        _item("ONSPD_AUG_2026.zip", ID_AUG),
        _item("ONSPD_NOV_2026.zip", ID_NOV),
        _item("ONSPD_FEB_2026_UK.zip", ID_FEB),
    )
    assert newest_download_from_listing(text) == (
        f"https://www.arcgis.com/sharing/rest/content/items/{ID_NOV}/data"
    )


def test_newest_download_from_listing_year_beats_month() -> None:
    text = _listing(
        _item("ONSPD_NOV_2025.zip", ID_AUG),
        _item("ONSPD_FEB_2026_UK.zip", ID_FEB),
    )
    assert newest_download_from_listing(text).endswith(f"/{ID_FEB}/data")


def test_newest_download_from_listing_ignores_other_owner_type_and_names() -> None:
    text = _listing(
        _item("ONSPD_NOV_2026.zip", ID_NOV, owner="someone_else"),
        _item("ONSPD_NOV_2026.zip", ID_NOV, type="Feature Service"),
        _item("ONSPD_NOV_2026_USER_GUIDE.zip", ID_NOV),
        _item("ONSPD_AUG_2026.zip", ID_AUG),
    )
    assert newest_download_from_listing(text).endswith(f"/{ID_AUG}/data")


def test_newest_download_from_listing_ignores_item_without_the_onspd_tag() -> None:
    text = _listing(
        _item("ONSPD_NOV_2026.zip", ID_NOV, tags=["Postcode Products"]),
        _item("ONSPD_AUG_2026.zip", ID_AUG),
    )
    assert newest_download_from_listing(text).endswith(f"/{ID_AUG}/data")


@pytest.mark.parametrize(
    "text",
    [
        _listing(),
        _listing(_item("something_else.zip", ID_NOV)),
        _listing(_item("ONSPD_NOV_2026.zip", "../../etc")),  # an id that is not 32 hex digits
        "not json",
        "[]",
        "{}",
    ],
)
def test_newest_download_from_listing_no_usable_item_fetch_error(text: str) -> None:
    with pytest.raises(FetchError):
        newest_download_from_listing(text)


def test_newest_download_from_listing_two_newest_editions_fetch_error() -> None:
    # Two different items for the newest edition: the file to load is not certain, so fail.
    text = _listing(_item("ONSPD_NOV_2026.zip", ID_NOV), _item("ONSPD_NOV_2026_UK.zip", ID_AUG))
    with pytest.raises(FetchError):
        newest_download_from_listing(text)


def test_newest_onspd_download_reads_the_portal_listing_over_https(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: list[str] = []

    def fake_fetch_text(url: str, *, max_bytes: int, timeout: float) -> str:
        seen.append(url)
        return _listing(_item("ONSPD_NOV_2026.zip", ID_NOV))

    monkeypatch.setattr(module, "fetch_text", fake_fetch_text)
    address = newest_onspd_download()
    assert address.startswith("https://www.arcgis.com/sharing/rest/content/items/")
    assert len(seen) == 1
    assert seen[0].startswith("https://www.arcgis.com/sharing/rest/search?")
    assert "PRD_ONSPD" in seen[0]
    assert OWNER in seen[0]


def _recorder(calls: list[str]) -> Callable[..., None]:
    def download(url: str, dest: Path, **_: object) -> None:
        calls.append(url)
        dest.write_bytes(b"")

    return download


def test_fetch_without_an_address_finds_the_newest_edition(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    calls: list[str] = []
    monkeypatch.setattr(module, "newest_onspd_download", lambda: "https://found.invalid/zip")
    monkeypatch.setattr(module, "download_https", _recorder(calls))
    ADAPTER.fetch(tmp_path / "raw")
    assert calls == ["https://found.invalid/zip"]


def test_fetch_with_an_address_does_not_look_one_up(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    def fail() -> str:
        raise AssertionError("looked an address up")

    calls: list[str] = []
    monkeypatch.setattr(module, "newest_onspd_download", fail)
    monkeypatch.setattr(module, "download_https", _recorder(calls))
    OnsPostcodeDirectory("https://given.invalid/x.csv").fetch(tmp_path / "raw")
    assert calls == ["https://given.invalid/x.csv"]


def test_adapter_and_source_id_exported() -> None:
    assert SOURCE_ID == "ons-postcode-directory"
    assert isinstance(ADAPTER, OnsPostcodeDirectory)


# --- the November 2026 file ---------------------------------------------------------------

# The first 55 real column names are longer; these are the ones the adapter reads, in the edition's
# order, with other real columns around them.
_NOV_HEADER = (
    "pcd7,pcd8,pcds,dointr,doterm,cty26cd,lad26cd,usrtypind,east1m,north1m,gridind,ctry26cd,"
    "lsoa01cd,lsoa11cd,pfa23cd,lat,long,lsoa21cd\n"
)


def _nov_row(
    pcds: str = "NB1 4XY",
    dointr: str = "198001",
    doterm: str = "",
    east: str = "400000",
    north: str = "0300000",
    grid: str = "1",
    country: str = "E92000001",
    lad: str = "E06999001",
) -> str:
    return (
        f"{pcds.replace(' ', '')},{pcds},{pcds},{dointr},{doterm},E99999999,{lad},0,{east},{north},"
        f"{grid},{country},E01999001,E01999011,E23999001,50.0,-1.0,E01999021\n"
    )


def _archive(csv: Path) -> Path:
    """The CSV as the main member of a synthetic archive that also holds the council names."""
    if zipfile.is_zipfile(csv):
        return csv
    return archive_of(csv, csv.with_suffix(".zip"))


def _tidy_rows(path: Path) -> list[tuple[str | None, ...]]:
    return list(OnsPostcodeDirectory("https://example.invalid/x").tidy(_archive(path)).rows)


def test_tidy_november_2026_header_names_map_to_our_columns(tmp_path: Path) -> None:
    raw = tmp_path / "raw.csv"
    raw.write_text(_NOV_HEADER + _nov_row())
    tidied = OnsPostcodeDirectory("https://example.invalid/x").tidy(_archive(raw))
    assert tuple(tidied.columns) == (
        "pcds",
        "dointr",
        "doterm",
        "oseast1m",
        "osnrth1m",
        "osgrdind",
        "ctry",
        "oslaua",
        "lsoa01",
        "lsoa11",
        "lsoa21",
        "pfa",
        "lad_name",
    )
    # The northing keeps the publisher's leading zero: it is text until the database casts it.
    assert list(tidied.rows) == [
        (
            "NB1 4XY",
            "198001",
            None,
            "400000",
            "0300000",
            "1",
            "E92000001",
            "E06999001",
            "E01999001",
            "E01999011",
            "E01999021",
            "E23999001",
            "Northbridge",
        )
    ]


def test_tidy_november_2026_crown_dependency_and_northern_ireland_rows(tmp_path: Path) -> None:
    raw = tmp_path / "raw.csv"
    raw.write_text(
        _NOV_HEADER
        + _nov_row("NB1 4XY")
        + _nov_row("NB8 1AA", east="", north="", grid="9", country="L93000001", lad="L99999999")
        + _nov_row("NB9 1AA", east="", north="", grid="9", country="M83000003", lad="L99999999")
        + _nov_row("NB0 1AA", country="N92000002")
    )
    rows = {row[0]: row for row in _tidy_rows(raw)}
    assert set(rows) == {"NB1 4XY", "NB8 1AA", "NB9 1AA"}  # Northern Ireland is not loaded
    assert rows["NB8 1AA"] == ("NB8 1AA", None, None, None, None, None, "L93000001", *[None] * 6)
    assert rows["NB9 1AA"][6] == "M83000003"


def test_tidy_edition_year_in_a_code_column_name_may_change(tmp_path: Path) -> None:
    # The next editions rename `ctry26cd`, `lad26cd` and `pfa23cd` (the year is the geography's).
    raw = tmp_path / "raw.csv"
    header = _NOV_HEADER.replace("ctry26cd", "ctry27cd").replace("lad26cd", "lad27cd")
    raw.write_text(header.replace("pfa23cd", "pfa27cd") + _nov_row())
    (row,) = _tidy_rows(raw)
    assert row[6] == "E92000001"
    assert row[7] == "E06999001"
    assert row[11] == "E23999001"


def test_tidy_two_columns_for_one_field_tidy_error_without_a_value(tmp_path: Path) -> None:
    raw = tmp_path / "raw.csv"
    raw.write_text(
        _NOV_HEADER.rstrip("\n") + ",ctry27cd\n" + _nov_row().rstrip("\n") + ",E92000001\n"
    )
    with pytest.raises(TidyError) as caught:
        _tidy_rows(raw)
    assert "ambiguous column ctry" in str(caught.value)
    assert "E92" not in str(caught.value)


def test_tidy_november_2026_missing_grid_column_names_our_column(tmp_path: Path) -> None:
    raw = tmp_path / "raw.csv"
    raw.write_text(_NOV_HEADER.replace("gridind", "gridquality") + _nov_row())
    with pytest.raises(TidyError) as caught:
        _tidy_rows(raw)
    assert str(caught.value) == "missing column osgrdind"


def test_tidy_november_2026_zip_layout_reads_only_the_csv_directory_file(tmp_path: Path) -> None:
    data = (_NOV_HEADER + _nov_row()).encode()
    raw = tmp_path / "raw.zip"
    members = {
        "Data/ONSPD_NOV_2026_UK.csv": data,
        "Data/ONSPD_NOV_2026_UK.txt": b"fixed width text, same rows",
        "Data/multi_csv/ONSPD_NOV_2026_UK_NB.csv": data,
        "Documents/CTRY Country names and codes UK as at 05_25.csv": b"a,b\n1,2\n",
        "User Guide/ONSPD User Guide Nov 2026.pdf": b"%PDF",
    }
    write_archive(raw, members)  # with the council names file the real archive holds
    assert len(_tidy_rows(raw)) == 1


def test_tidy_name_columns_next_to_the_code_columns_are_ignored(tmp_path: Path) -> None:
    raw = tmp_path / "raw.csv"
    header = _NOV_HEADER.rstrip("\n") + ",lad26nm,ctry26nm\n"
    raw.write_text(header + _nov_row().rstrip("\n") + ",Somewhere,England\n")
    (row,) = _tidy_rows(raw)
    assert row[6] == "E92000001"
    assert row[7] == "E06999001"


def test_tidy_old_and_new_names_together_tidy_error(tmp_path: Path) -> None:
    raw = tmp_path / "raw.csv"
    raw.write_text(
        _NOV_HEADER.rstrip("\n") + ",oslaua\n" + _nov_row().rstrip("\n") + ",E06999002\n"
    )
    with pytest.raises(TidyError) as caught:
        _tidy_rows(raw)
    assert str(caught.value) == "ambiguous column oslaua"
