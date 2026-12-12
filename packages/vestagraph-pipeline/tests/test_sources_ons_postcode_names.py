"""The council names in the postcode directory edition (batch 3, R7 fix round, review I1).

The real archive (ONSPD November 2026, read on 12 Dec 2026 with ranged requests, no full download)
holds `Documents/LAD Local Authority District names and codes UK as at 04_25.csv` with the header
`LAD25CD,LAD25NM,LAD25NMW` (code, name, Welsh name; 361 rows: England, Wales, Scotland and
Northern Ireland's 11, whose postcodes are not loaded). In the same read, every non-blank
`lad26cd` of the 2026 directory file (Northern Ireland and the crown dependencies' placeholder
aside) was in that names file. The adapter reads it in `tidy` and writes the council's name next to
its code (`lad_name`), so the name shares the edition, the source and the licence. A council code
with no name fails the tidy, and no value is ever named in the message.
"""

from __future__ import annotations

from pathlib import Path

import pytest
from onspd_support import MAIN_MEMBER, NAMES_MEMBER, SAMPLE, names_file, write_archive
from vestagraph_pipeline.run import TidyError
from vestagraph_pipeline.sources.ons_postcode_directory import COLUMNS, OnsPostcodeDirectory


def _rows(path: Path) -> dict[str, tuple[str | None, ...]]:
    tidied = OnsPostcodeDirectory("https://example.invalid/x").tidy(path)
    return {r[0] or "": r for r in tidied.rows}


def _archive(tmp_path: Path, names: bytes) -> Path:
    return write_archive(
        tmp_path / "raw.zip", {MAIN_MEMBER: SAMPLE.read_bytes(), NAMES_MEMBER: names}
    )


def test_onspd_names_column_is_last_and_named_lad_name() -> None:
    assert COLUMNS[-1] == "lad_name"
    assert COLUMNS.index("oslaua") < COLUMNS.index("lad_name")


def test_onspd_tidy_council_name_from_the_documents_names_file(tmp_path: Path) -> None:
    raw = write_archive(tmp_path / "raw.zip", {MAIN_MEMBER: SAMPLE.read_bytes()})
    rows = _rows(raw)
    name = COLUMNS.index("lad_name")
    assert rows["NB1 4XY"][name] == "Northbridge"
    assert rows["NB6 1AA"][name] == "Westvale"  # a Welsh row is named too (the file is UK wide)
    assert rows["NB7 1AA"][name] == "Northfells"
    assert rows["NB4 1AA"][name] is None  # no council code: no name, never an empty string
    assert rows["NB8 1AA"][name] is None  # a crown dependency row keeps only its country code


def test_onspd_tidy_council_code_without_a_name_tidy_error_without_the_code(
    tmp_path: Path,
) -> None:
    names = names_file(SAMPLE.read_bytes()).replace(b"E06999001,Northbridge,\n", b"")
    with pytest.raises(TidyError) as caught:
        _rows(_archive(tmp_path, names))
    assert "E06999001" not in str(caught.value)
    assert "NB1" not in str(caught.value)


def test_onspd_tidy_blank_council_name_tidy_error(tmp_path: Path) -> None:
    names = names_file(SAMPLE.read_bytes()).replace(b"E06999001,Northbridge,", b"E06999001,,")
    with pytest.raises(TidyError):
        _rows(_archive(tmp_path, names))


def test_onspd_tidy_zip_without_names_file_tidy_error(tmp_path: Path) -> None:
    raw = write_archive(tmp_path / "raw.zip", {MAIN_MEMBER: SAMPLE.read_bytes()}, names=False)
    with pytest.raises(TidyError):
        _rows(raw)


def test_onspd_tidy_two_names_files_tidy_error(tmp_path: Path) -> None:
    names = names_file(SAMPLE.read_bytes())
    raw = write_archive(
        tmp_path / "raw.zip",
        {
            MAIN_MEMBER: SAMPLE.read_bytes(),
            NAMES_MEMBER: names,
            NAMES_MEMBER.replace("04_25", "04_24"): names,
        },
    )
    with pytest.raises(TidyError):
        _rows(raw)


def test_onspd_tidy_code_listed_twice_tidy_error(tmp_path: Path) -> None:
    names = names_file(SAMPLE.read_bytes()) + b"E06999001,Other name,\n"
    with pytest.raises(TidyError):
        _rows(_archive(tmp_path, names))


def test_onspd_tidy_names_file_year_in_its_header_may_change(tmp_path: Path) -> None:
    names = names_file(SAMPLE.read_bytes())
    names = names.replace(b"LAD25CD,LAD25NM,LAD25NMW", b"LAD26CD,LAD26NM,LAD26NMW")
    assert _rows(_archive(tmp_path, names))["NB1 4XY"][COLUMNS.index("lad_name")] == "Northbridge"


def test_onspd_tidy_names_file_missing_a_column_tidy_error(tmp_path: Path) -> None:
    with pytest.raises(TidyError):
        _rows(_archive(tmp_path, b"code,name\nE06999001,Northbridge\n"))


def test_onspd_tidy_names_member_date_may_change_with_the_edition(tmp_path: Path) -> None:
    """The next edition's member reads "as at 04_26" and its headers LAD26CD and LAD26NM."""
    names = names_file(SAMPLE.read_bytes())
    names = names.replace(b"LAD25CD,LAD25NM,LAD25NMW", b"LAD26CD,LAD26NM,LAD26NMW")
    raw = write_archive(
        tmp_path / "raw.zip",
        {MAIN_MEMBER: SAMPLE.read_bytes(), NAMES_MEMBER.replace("04_25", "04_26"): names},
    )
    assert _rows(raw)["NB1 4XY"][COLUMNS.index("lad_name")] == "Northbridge"
