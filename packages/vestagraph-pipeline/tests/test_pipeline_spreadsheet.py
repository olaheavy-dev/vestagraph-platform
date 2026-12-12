"""The shared spreadsheet reader (issue #526, Task 2).

Sample files are made by `sheet_support`; nothing is copied from a publisher.
"""

from __future__ import annotations

from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from python_calamine import CalamineError
from sheet_support import Rows, write_ods, write_xlsx
from vestagraph_pipeline import spreadsheet
from vestagraph_pipeline.dates import MONTHS
from vestagraph_pipeline.run import TidyError
from vestagraph_pipeline.spreadsheet import read_sheet, sheet_rows

SHEET = "Data"
ROWS: Rows = [
    ["Area", "Count", "Note"],
    ["Alpha", 3, "x"],
    ["Beta", 4, "y"],
]


def test_read_sheet_xlsx_returns_named_columns(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, ROWS)
    result = read_sheet(path, SHEET, ["Note", "Area"])
    assert result.header_row == 1
    assert list(result.rows) == [(2, ("x", "Alpha")), (3, ("y", "Beta"))]


def test_read_sheet_ods_returns_named_columns(tmp_path: Path) -> None:
    path = write_ods(tmp_path / "a.ods", SHEET, ROWS)
    result = read_sheet(path, SHEET, ["Note", "Area"])
    assert list(result.rows) == [(2, ("x", "Alpha")), (3, ("y", "Beta"))]


def test_read_sheet_header_moved_down_is_found(tmp_path: Path) -> None:
    rows: Rows = [["Title text", None, None], [None, None, None], *ROWS]
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, rows)
    result = read_sheet(path, SHEET, ["Area", "Count"])
    assert result.header_row == 3
    assert list(result.rows) == [(4, ("Alpha", "3")), (5, ("Beta", "4"))]


def test_read_sheet_header_beyond_search_rows_fails(tmp_path: Path) -> None:
    rows: Rows = [["junk"], ["junk"], *ROWS]
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, rows)
    with pytest.raises(TidyError):
        read_sheet(path, SHEET, ["Area"], header_search_rows=2)


def test_read_sheet_header_cells_are_stripped(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, [[" Area ", "Count "], ["Alpha", 1]])
    assert list(read_sheet(path, SHEET, ["Area", "Count"]).rows) == [(2, ("Alpha", "1"))]


def test_read_sheet_missing_column_fails_naming_it(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, ROWS)
    with pytest.raises(TidyError) as error:
        read_sheet(path, SHEET, ["Area", "Missing one"])
    assert "Missing one" in str(error.value)
    assert "Area" not in str(error.value)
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
    assert list(result.rows) == [
        (2, ("Alpha", None)),
        (3, (None, None)),
        (4, ("Beta", "2")),
    ]


def test_read_sheet_cell_text_forms(tmp_path: Path) -> None:
    rows: Rows = [["Value"], [2], [2.0], [1471.7], ["  padded  "], ["[x]"], [-0.5]]
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, rows)
    values = [cells[0] for _, cells in read_sheet(path, SHEET, ["Value"]).rows]
    assert values == ["2", "2", "1471.7", "padded", "[x]", "-0.5"]


def test_read_sheet_short_row_pads_with_none(tmp_path: Path) -> None:
    rows: Rows = [["Area", "Count"], ["Alpha"]]
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, rows)
    assert list(read_sheet(path, SHEET, ["Area", "Count"]).rows) == [(2, ("Alpha", None))]


@pytest.mark.parametrize("writer", [write_xlsx, write_ods])
def test_read_sheet_row_numbers_are_spreadsheet_rows(
    tmp_path: Path, writer: Callable[[Path, str, Rows], Path]
) -> None:
    rows: Rows = [[None], [None], [None], [None], [None, "Area", "Count"], [None, "x", 1]]
    path = writer(tmp_path / "a.file", SHEET, rows)
    result = read_sheet(path, SHEET, ["Area", "Count"])
    assert result.header_row == 5
    assert list(result.rows) == [(6, ("x", "1"))]


def test_read_sheet_repeated_wanted_header_fails_naming_sheet(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, [["Area", "Count", "Area"], ["Alpha", 1, "x"]])
    with pytest.raises(TidyError) as error:
        read_sheet(path, SHEET, ["Area", "Count"])
    assert SHEET in str(error.value)
    assert "Alpha" not in str(error.value)


def test_read_sheet_repeated_unwanted_header_is_fine(tmp_path: Path) -> None:
    path = write_xlsx(
        tmp_path / "a.xlsx", SHEET, [["Area", "Count", "Note", "Note"], ["A", 1, 2, 3]]
    )
    assert list(read_sheet(path, SHEET, ["Area", "Count"]).rows) == [(2, ("A", "1"))]


def test_sheet_rows_returns_rows(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, ROWS)
    assert sheet_rows(path, SHEET) == [
        ["Area", "Count", "Note"],
        ["Alpha", 3.0, "x"],
        ["Beta", 4.0, "y"],
    ]


def test_sheet_rows_missing_sheet_fails_naming_it(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, ROWS)
    with pytest.raises(TidyError, match="'Other'"):
        sheet_rows(path, "Other")


def test_months_english_names_map_to_numbers() -> None:
    assert list(MONTHS) == [
        "january",
        "february",
        "march",
        "april",
        "may",
        "june",
        "july",
        "august",
        "september",
        "october",
        "november",
        "december",
    ]
    assert list(MONTHS.values()) == list(range(1, 13))


def test_read_sheet_damaged_rows_raise_tidy_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    path = write_xlsx(tmp_path / "a.xlsx", SHEET, ROWS)

    class DamagedSheet:
        def iter_rows(self) -> Iterator[list[object]]:
            yield ["Area", "Count", "Note"]
            yield ["Alpha", 3, "x"]
            raise CalamineError("secret cell value")

    monkeypatch.setattr(spreadsheet, "_open_sheet", lambda *_: DamagedSheet())
    result = read_sheet(path, SHEET, ["Area"])
    with pytest.raises(TidyError, match="could not be read") as error:
        list(result.rows)
    assert "secret" not in str(error.value)
