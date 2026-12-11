"""The shared spreadsheet reader (issue #526, Task 2).

Sample files are made by `sheet_support`; nothing is copied from a publisher.
"""

from __future__ import annotations

from pathlib import Path

import pytest
from sheet_support import Rows, write_ods, write_xlsx
from vestagraph_pipeline.run import TidyError
from vestagraph_pipeline.spreadsheet import read_sheet

SHEET = "Data"
ROWS: Rows = [
    ["Area", "Count", "Note"],
    ["Alpha", 3, "x"],
    ["Beta", 4, "y"],
]


def test_read_sheet_xlsx_returns_named_columns(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, ROWS)
    result = read_sheet(path, SHEET, ["Note", "Area"])
    assert result.header_row == 0
    assert list(result.rows) == [("x", "Alpha"), ("y", "Beta")]


def test_read_sheet_ods_returns_named_columns(tmp_path: Path) -> None:
    path = write_ods(tmp_path / "a.ods", SHEET, ROWS)
    result = read_sheet(path, SHEET, ["Note", "Area"])
    assert list(result.rows) == [("x", "Alpha"), ("y", "Beta")]


def test_read_sheet_header_moved_down_is_found(tmp_path: Path) -> None:
    rows: Rows = [["Title text", None, None], [None, None, None], *ROWS]
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, rows)
    result = read_sheet(path, SHEET, ["Area", "Count"])
    assert result.header_row == 2
    assert list(result.rows) == [("Alpha", "3"), ("Beta", "4")]


def test_read_sheet_header_beyond_search_rows_fails(tmp_path: Path) -> None:
    rows: Rows = [["junk"], ["junk"], *ROWS]
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, rows)
    with pytest.raises(TidyError):
        read_sheet(path, SHEET, ["Area"], header_search_rows=2)


def test_read_sheet_header_cells_are_stripped(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, [[" Area ", "Count "], ["Alpha", 1]])
    assert list(read_sheet(path, SHEET, ["Area", "Count"]).rows) == [("Alpha", "1")]


def test_read_sheet_missing_column_fails_naming_it(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, ROWS)
    with pytest.raises(TidyError) as error:
        read_sheet(path, SHEET, ["Area", "Missing one"])
    assert "Missing one" in str(error.value)
    assert SHEET in str(error.value)
    assert "Alpha" not in str(error.value)


def test_read_sheet_missing_sheet_fails(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, ROWS)
    with pytest.raises(TidyError) as error:
        read_sheet(path, "Other", ["Area"])
    assert "Other" in str(error.value)


def test_read_sheet_unreadable_file_fails(tmp_path: Path) -> None:
    path = tmp_path / "bad.xlsx"
    path.write_bytes(b"not a spreadsheet")
    with pytest.raises(TidyError):
        read_sheet(path, SHEET, ["Area"])


def test_read_sheet_empty_cell_is_none(tmp_path: Path) -> None:
    rows: Rows = [["Area", "Count"], ["Alpha", None], [None, "  "], ["Beta", 2]]
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, rows)
    result = read_sheet(path, SHEET, ["Area", "Count"])
    assert list(result.rows) == [("Alpha", None), (None, None), ("Beta", "2")]


def test_read_sheet_cell_text_forms(tmp_path: Path) -> None:
    rows: Rows = [["Value"], [2], [2.0], [1471.7], ["  padded  "], ["[x]"], [-0.5]]
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, rows)
    values = [row[0] for row in read_sheet(path, SHEET, ["Value"]).rows]
    assert values == ["2", "2", "1471.7", "padded", "[x]", "-0.5"]


def test_read_sheet_short_row_pads_with_none(tmp_path: Path) -> None:
    rows: Rows = [["Area", "Count"], ["Alpha"]]
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, rows)
    assert list(read_sheet(path, SHEET, ["Area", "Count"]).rows) == [("Alpha", None)]
