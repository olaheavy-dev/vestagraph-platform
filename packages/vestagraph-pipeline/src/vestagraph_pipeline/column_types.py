"""Would PostgreSQL accept this text as a value of this column type? (ticket #536, BE-54).

An adapter declares a database type for its numeric columns, and a value that does not fit makes
the whole load fail (`load-error:22P02`, or `22003` for an integer out of range) with no column
or row named. This module answers the same question in Python, before any load, so a contract
test can name the source, row and column. It follows PostgreSQL's input rules for the types in
`editions.COLUMN_TYPES` (https://www.postgresql.org/docs/17/datatype-numeric.html), with one
deliberate difference: `numeric` and `double precision` refuse `NaN` and `Infinity`, which a
published count or ratio never holds, so a refusal here is on the safe side.

The functions take text only and never put a value in a message.
"""

import re
from datetime import date, datetime

_INTEGER = re.compile(r"[+-]?[0-9]+")
_NUMBER = re.compile(r"[+-]?([0-9]+(\.[0-9]*)?|\.[0-9]+)([eE][+-]?[0-9]+)?")
_ISO_DATE = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
# PostgreSQL's boolean input: these words (case-insensitive) and their unique prefixes.
_BOOLEAN = frozenset(
    {"t", "tr", "tru", "true", "f", "fa", "fal", "fals", "false", "y", "ye", "yes", "n", "no"}
    | {"on", "of", "off", "1", "0"}
)
# PostgreSQL trims only these (its `isspace`): not a no-break space or other Unicode white space.
_PG_WHITE_SPACE = " \t\n\r\f\v"
_INT_RANGE = {"integer": 2**31, "bigint": 2**63}


def check_value(kind: str, text: str) -> bool:
    """True if PostgreSQL would store `text` in a column of type `kind`.

    Leading and trailing ASCII white space is allowed, as PostgreSQL allows it. Raises
    `ValueError` for a `kind` that is not in `editions.COLUMN_TYPES`.
    """
    value = text.strip(_PG_WHITE_SPACE)
    if kind == "text":
        return True
    if kind in _INT_RANGE:
        if not _INTEGER.fullmatch(value):
            return False
        limit = _INT_RANGE[kind]
        return -limit <= int(value) < limit
    if kind in ("numeric", "double precision"):
        return _NUMBER.fullmatch(value) is not None
    if kind == "date":
        if not _ISO_DATE.fullmatch(value):
            return False
        try:
            date.fromisoformat(value)
        except ValueError:
            return False
        return True
    if kind == "boolean":
        return value.lower() in _BOOLEAN
    if kind == "timestamptz":
        try:
            datetime.fromisoformat(value)
        except ValueError:
            return False
        return True
    raise ValueError("unsupported column type")
