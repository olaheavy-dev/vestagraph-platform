"""Would PostgreSQL accept this text as a value of this column type? (ticket #536, BE-54).

An adapter declares a database type for its numeric columns, and a value that does not fit makes
the whole load fail (`load-error:22P02`, or `22003` for an integer out of range) with no column
or row named. This module answers the same question in Python, before any load, so a contract
test can name the source, row and column. It follows PostgreSQL's input rules for the types in
`editions.COLUMN_TYPES` (https://www.postgresql.org/docs/18/datatype-numeric.html), with these
deliberate differences. Almost all are on the safe side (this module refuses what PostgreSQL would
accept). One is not: the exponent bound ignores the digits before the `e`, so a value at the very
edge of PostgreSQL's range (for example `10e131071` as numeric or `2e308` as double precision) is
accepted here and refused by PostgreSQL. No published figure comes near those values, and the load
would still fail safely, as a load error, never as wrong data.

- `numeric` and `double precision` refuse `NaN` and `Infinity`, which a published count or ratio
  never holds.
- Integers refuse digit separators (`1_000`, accepted by PostgreSQL 16 and later) and `0x`, `0o`
  and `0b` forms; they also refuse more than 19 significant digits before converting.
- `date` accepts only `YYYY-MM-DD`, not the other styles PostgreSQL reads (`20261211`,
  `12/11/2026`).
- `numeric` and `double precision` refuse an exponent outside a fixed range (`_NUMERIC_EXPONENT`,
  `_DOUBLE_EXPONENT`) whatever the mantissa, so a few valid extremes such as `1000e-310` are
  refused.
- White space is trimmed as PostgreSQL does (ASCII only).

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
# A bigint has at most 19 digits; a longer string (after leading zeros) cannot fit, and converting
# a very long one with `int()` would raise Python's own ValueError (limit of 4,300 digits).
_MAX_INT_DIGITS = 19
# PostgreSQL 18 numeric (unchanged from 17): up to 131072 digits before and 16383 after the decimal point, so
# `1e200000` fails with "value overflows numeric format"
# (https://www.postgresql.org/docs/18/datatype-numeric.html#DATATYPE-NUMERIC-DECIMAL).
_NUMERIC_EXPONENT = range(-16383, 131072)
# double precision: IEEE 754 binary64, about 1E-307 to 1E+308 (same page, floating-point section).
_DOUBLE_EXPONENT = range(-307, 309)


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
        digits = value.lstrip("+-").lstrip("0")
        if len(digits) > _MAX_INT_DIGITS:
            return False
        number = int(digits or "0")
        limit = _INT_RANGE[kind]
        return -limit <= (-number if value.startswith("-") else number) < limit
    if kind in ("numeric", "double precision"):
        match = _NUMBER.fullmatch(value)
        if match is None:
            return False
        exponent = match.group(3)
        if exponent is None:
            return True
        allowed = _NUMERIC_EXPONENT if kind == "numeric" else _DOUBLE_EXPONENT
        # An exponent with an absurd number of digits is refused before it is converted.
        digits = exponent[1:].lstrip("+-").lstrip("0")
        return len(digits) <= 7 and int(exponent[1:]) in allowed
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
