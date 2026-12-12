import json
from pathlib import Path

import pytest
from psycopg import sql
from vestagraph_pipeline.identifiers import (
    column_name,
    index_name,
    qualified_table,
    qualified_view,
    table_name,
    view_name,
)


def _text(identifier: sql.Identifier) -> str:
    # The unquoted name.
    return identifier.as_string().strip(chr(34))


def test_identifiers_hyphenated_id_safe_name() -> None:
    assert isinstance(table_name("police-uk-crime", 7), sql.Identifier)
    assert _text(table_name("police-uk-crime", 7)) == "police_uk_crime_e7"
    assert _text(view_name("police-uk-crime")) == "police_uk_crime_current"


@pytest.mark.parametrize(
    "bad",
    ["", "Police", "police uk", "a", 'x"; DROP TABLE y; --', "9lives", "x" * 42, "police_uk"],
)
def test_identifiers_unsafe_id_rejected(bad: str) -> None:
    with pytest.raises(ValueError, match="source id"):
        table_name(bad, 1)
    with pytest.raises(ValueError, match="source id"):
        view_name(bad)


@pytest.mark.parametrize("bad", [0, -1])
def test_identifiers_edition_below_one_rejected(bad: int) -> None:
    with pytest.raises(ValueError, match="edition"):
        table_name("police-uk-crime", bad)


def test_identifiers_longest_id_fits_postgres_limit() -> None:
    longest = "a" + "b" * 40  # 41 characters, the register's maximum
    assert len(_text(table_name(longest, 999_999_999))) <= 63
    assert len(_text(view_name(longest))) <= 63


def test_identifiers_column_name_safe_and_unsafe() -> None:
    assert _text(column_name("crime_type")) == "crime_type"
    for bad in ["", "Crime", "a b", 'x"y', "1a", "a-b", "x" * 64]:
        with pytest.raises(ValueError, match="column name"):
            column_name(bad)


def test_identifiers_qualified_names_in_area_schema() -> None:
    assert qualified_table("police-uk-crime", 7).as_string() == '"area"."police_uk_crime_e7"'
    assert qualified_view("police-uk-crime").as_string() == '"area"."police_uk_crime_current"'


def _longest_register_source_id() -> str:
    path = Path(__file__).parents[3] / "packages/fixtures/reference/source-register.json"
    ids: list[str] = [s["id"] for s in json.loads(path.read_text())["sources"]]
    return max(ids, key=len)


@pytest.mark.parametrize("source_id", [_longest_register_source_id(), "a" + "b" * 40])
@pytest.mark.parametrize("suffix", ["uq", "ix0", "ix12", "ix999"])
def test_index_name_longest_id_large_edition_fits_postgresql_limit(
    source_id: str, suffix: str
) -> None:
    name = _text(index_name(source_id, 999_999_999, suffix))

    assert len(name.encode()) <= 63
    assert name.endswith(f"_{suffix}")


def test_index_name_edition_out_of_range_rejected() -> None:
    for edition in (0, 10**9):
        with pytest.raises(ValueError, match="edition"):
            index_name("police-uk-crime", edition, "uq")


@pytest.mark.parametrize(
    "suffix", ["", "UQ", "ix", "ix1000", "x1", 'uq"; DROP', "uq_", "ix-1", " uq"]
)
def test_index_name_unexpected_suffix_rejected(suffix: str) -> None:
    with pytest.raises(ValueError, match="suffix"):
        index_name("police-uk-crime", 1, suffix)
