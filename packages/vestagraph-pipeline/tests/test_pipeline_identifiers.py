import pytest
from psycopg import sql
from vestagraph_pipeline.identifiers import (
    column_name,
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
