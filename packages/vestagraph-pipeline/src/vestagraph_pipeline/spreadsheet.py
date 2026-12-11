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

Error messages name the sheet and the missing columns only, never a cell value.
"""

import itertools
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from datetime import date, datetime, time
from pathlib import Path
from typing import Any

from python_calamine import CalamineError, CalamineWorkbook, WorksheetNotFound

from vestagraph_pipeline.run import TidyError


@dataclass(frozen=True)
class SheetRows:
    """`header_row` is the 0-based index of the header among the rows calamine returns."""

    header_row: int
    rows: Iterator[tuple[str | None, ...]]


def _text(value: Any) -> str | None:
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


def read_sheet(
    path: Path, sheet: str, columns: Sequence[str], *, header_search_rows: int = 10
) -> SheetRows:
    """Find the header row within `header_search_rows` and return the `columns`, in that order."""
    try:
        workbook = CalamineWorkbook.from_path(str(path))
        try:
            data = workbook.get_sheet_by_name(sheet)
        finally:
            workbook.close()
    except WorksheetNotFound:
        raise TidyError(f"the file has no sheet named {sheet!r}") from None
    except CalamineError, OSError, ValueError:
        raise TidyError("the file could not be read as a spreadsheet") from None

    wanted = list(columns)
    for index, row in enumerate(itertools.islice(data.iter_rows(), header_search_rows)):
        names = [_text(cell) for cell in row]
        if all(name in names for name in wanted):
            positions = [names.index(name) for name in wanted]
            return SheetRows(index, _project(data.iter_rows(), index + 1, positions))
    raise TidyError(
        f"sheet {sheet!r}: no header row with columns {wanted!r}"
        f" in the first {header_search_rows} rows"
    )


def _project(
    rows: Iterator[list[Any]], start: int, positions: Sequence[int]
) -> Iterator[tuple[str | None, ...]]:
    for row in itertools.islice(rows, start, None):
        yield tuple(_text(row[p]) if p < len(row) else None for p in positions)
