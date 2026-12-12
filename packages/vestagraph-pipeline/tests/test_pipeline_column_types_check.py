"""`check_value` follows PostgreSQL's input rules (ticket #536)."""

import pytest
from vestagraph_pipeline.column_types import check_value


@pytest.mark.parametrize(
    ("kind", "text", "expected"),
    [
        ("integer", "7", True),
        ("integer", " 7 ", True),
        ("integer", "+7", True),
        ("integer", "-7", True),
        ("integer", "007", True),
        ("integer", "2147483647", True),
        ("integer", "-2147483648", True),
        ("integer", "2147483648", False),
        ("integer", "-2147483649", False),
        ("integer", "7.0", False),
        ("integer", "1e3", False),
        ("integer", "1,000", False),
        ("integer", "", False),
        ("integer", "seven", False),
        ("bigint", "9223372036854775807", True),
        ("bigint", "9223372036854775808", False),
        ("numeric", "2.50", True),
        ("numeric", "-1.5", True),
        ("numeric", "+1.5", True),
        ("numeric", ".5", True),
        ("numeric", "5.", True),
        ("numeric", "1e-05", True),
        ("numeric", "1E+5", True),
        ("numeric", " 3 ", True),
        ("numeric", "1,5", False),
        ("numeric", "1e", False),
        ("numeric", "NaN", False),
        ("numeric", "Infinity", False),
        ("numeric", "1_0", False),
        ("integer", "\u00a05", False),
        ("integer", "5\u00a0", False),
        ("numeric", "\u00a05", False),
        ("integer", "\t5\x0b\x0c\r\n", True),
        ("numeric", "", False),
        ("numeric", ".", False),
        ("date", "2026-10-01", True),
        ("date", " 2026-10-01 ", True),
        ("date", "2026-02-30", False),
        ("date", "2026-10", False),
        ("date", "202610", False),
        ("boolean", "TRUE", True),
        ("boolean", " no ", True),
        ("boolean", "o", False),
        ("boolean", "maybe", False),
        ("text", "anything at all", True),
        ("text", "", True),
        ("timestamptz", "2026-10-01T12:00:00+00:00", True),
        ("timestamptz", "yesterday", False),
    ],
)
def test_check_value_follows_postgresql_input(kind: str, text: str, expected: bool) -> None:
    assert check_value(kind, text) is expected


def test_check_value_unknown_type_raises() -> None:
    with pytest.raises(ValueError, match="unsupported"):
        check_value("money", "1")


@pytest.mark.parametrize("kind", ["integer", "bigint"])
def test_check_value_very_long_digit_string_is_false_not_error(kind: str) -> None:
    # Python's int() refuses more than 4,300 digits with its own ValueError.
    assert check_value(kind, "9" * 5000) is False
    assert check_value(kind, "-" + "1" * 5000) is False


def test_check_value_long_run_of_leading_zeros_still_fits() -> None:
    # PostgreSQL reads the value, not the width.
    assert check_value("integer", "0" * 5000 + "7") is True


@pytest.mark.parametrize(
    ("kind", "text", "expected"),
    [
        # PostgreSQL 17 numeric: 131072 digits before, 16383 after the decimal point.
        ("numeric", "1e131071", True),
        ("numeric", "1e131072", False),
        ("numeric", "1e200000", False),
        ("numeric", "1e-16383", True),
        ("numeric", "1e-16384", False),
        ("numeric", "1e" + "9" * 5000, False),
        ("numeric", "1e-" + "9" * 5000, False),
        ("numeric", "1e+0003", True),
        ("double precision", "1e308", True),
        ("double precision", "1e309", False),
        ("double precision", "1e999", False),
        ("double precision", "1e-307", True),
        ("double precision", "1e-400", False),
    ],
)
def test_check_value_exponent_outside_postgresql_range_is_false(
    kind: str, text: str, expected: bool
) -> None:
    assert check_value(kind, text) is expected
