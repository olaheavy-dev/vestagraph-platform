"""Read named columns from one sheet of an .xlsx or .ods file (issue #526).

Uses python-calamine (https://pypi.org/project/python-calamine/, a binding to the Rust calamine
reader). Calls used: `CalamineWorkbook.from_path(path)` opens the file; `get_sheet_by_name(name)`
picks the sheet by exact name (never by position); `CalamineSheet.iter_rows()` yields each row
as a list of Python values. Calamine parses the whole sheet into memory when the sheet is
picked (it has no streaming reader), and `iter_rows` then converts one row at a time. The
sheets used here are small, so this is accepted.

Cell text: a string is stripped; an empty or blank cell is None; a whole float is written as an
integer ("2", not "2.0"); any other float is `repr(float)` (shortest round-trip, "1471.7"); a
date or datetime is ISO text. Nothing else is changed, so a publisher's marker such as "[x]"
stays text for the adapter to decide about.

Row numbers: calamine 0.10's `iter_rows` starts at the sheet's first row (leading blank rows are
yielded as blank rows; checked for .xlsx and .ods, and kept honest by
`test_read_sheet_row_numbers_are_spreadsheet_rows`), so a row's 1-based spreadsheet number is its
position in `iter_rows` plus one. `sheet.start` is not needed for rows (it only gives the offset
of the first non-empty cell).

Error messages name the sheet and the missing columns only, never a cell value.
"""

import itertools
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from datetime import date, datetime, time
from pathlib import Path
from typing import Any

from python_calamine import CalamineError, CalamineSheet, CalamineWorkbook, WorksheetNotFound

from vestagraph_pipeline.run import TidyError


@dataclass(frozen=True)
class SheetRows:
    """`header_row` is the header's row number as the spreadsheet shows it (1-based).

    `rows` yields `(row_number, cells)` for each row after the header, with the same 1-based
    spreadsheet row numbers, so an adapter can name a row in an error ("sheet X, row 7").
    """

    header_row: int
    rows: Iterator[tuple[int, tuple[str | None, ...]]]


def cell_text(value: Any) -> str | None:
    """A cell as the publisher's text: stripped, blank as None, whole floats without \".0\"."""
    if value is None:
        return None
    if isinstance(value, bool):
        return str(value)
    if isinstance(value, float):
        return str(int(value)) if value.is_integer() else repr(value)
    if isinstance(value, datetime | date | time):
        return value.isoformat()
    text = str(value).strip()
    return text or None


def sheet_rows(path: Path, sheet: str) -> list[list[Any]]:
    """Every row of the sheet named exactly `sheet`, as calamine gives them (raw cell values).

    Fails with `TidyError` naming the sheet (never a cell value) if the file cannot be read or
    has no such sheet.
    """
    return list(_guarded_rows(_open_sheet(path, sheet)))


def _open_sheet(path: Path, sheet: str) -> CalamineSheet:
    try:
        workbook = CalamineWorkbook.from_path(str(path))
        try:
            return workbook.get_sheet_by_name(sheet)
        finally:
            workbook.close()
    except WorksheetNotFound:
        raise TidyError(f"the file has no sheet named {sheet!r}") from None
    except CalamineError, OSError, ValueError:
        raise TidyError("the file could not be read as a spreadsheet") from None


def _guarded_rows(data: CalamineSheet) -> Iterator[list[Any]]:
    """`data.iter_rows()`, one row at a time, with a calamine failure mapped to `TidyError`."""
    try:
        yield from data.iter_rows()
    except CalamineError, OSError, ValueError:
        raise TidyError("the file could not be read as a spreadsheet") from None


def read_sheet(
    path: Path, sheet: str, columns: Sequence[str], *, header_search_rows: int = 10
) -> SheetRows:
    """Find the header row within `header_search_rows` and return the `columns`, in that order."""
    data = _open_sheet(path, sheet)

    wanted = list(columns)
    best_missing = wanted
    for index, row in enumerate(itertools.islice(_guarded_rows(data), header_search_rows)):
        names = {cell_text(cell) for cell in row}
        missing = [name for name in wanted if name not in names]
        if not missing:
            texts = [cell_text(cell) for cell in row]
            if any(texts.count(name) > 1 for name in wanted):
                raise TidyError(
                    f"sheet {sheet!r}: a wanted column name appears twice in the header"
                )
            positions = [texts.index(name) for name in wanted]
            return SheetRows(index + 1, _project(_guarded_rows(data), index + 1, positions))
        if len(missing) < len(best_missing):
            best_missing = missing
    raise TidyError(
        f"sheet {sheet!r}: no header row in the first {header_search_rows} rows"
        f" with the columns {best_missing!r}"
    )


def _project(
    rows: Iterator[list[Any]], start: int, positions: Sequence[int]
) -> Iterator[tuple[int, tuple[str | None, ...]]]:
    """Yield `(1-based row number, cells)` for each row from 0-based index `start`."""
    for index, row in itertools.islice(enumerate(rows), start, None):
        yield index + 1, tuple(cell_text(row[p]) if p < len(row) else None for p in positions)
