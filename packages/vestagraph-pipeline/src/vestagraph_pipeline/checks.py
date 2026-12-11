"""Checks on a candidate edition, written as SQL over its table (decisions 0061 and 0062).

The checks read the source's Table Schema from the register: every field is present and each
constraint holds. The row-change check compares the row count with the live edition's. Details
carry counts and names, never a row value. Missing data is never read as clean (rule 7): a
record with no Table Schema fails, and so does an empty table unless `emptyIsValid`.
"""

from dataclasses import dataclass
from decimal import Decimal

import psycopg
from psycopg import sql
from psycopg.types.json import Jsonb

from vestagraph_pipeline.editions import (
    Connection,
    EditionStateError,
    _status,
    source_lock,
)
from vestagraph_pipeline.identifiers import column_name, qualified_table, table_name
from vestagraph_pipeline.register import FieldSpec, SourceRecord


@dataclass(frozen=True)
class CheckResult:
    name: str
    passed: bool
    detail: str


# Table Schema types whose enum members are compared as numbers, not as text.
_NUMERIC_TYPES = frozenset({"number", "integer"})


def _enum_text(value: str | int | float | bool) -> str:
    """How PostgreSQL prints the value as text."""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def _count(conn: Connection, query: sql.Composed) -> int:
    row = conn.execute(query).fetchone()
    assert row is not None  # noqa: S101  # count(*) always returns a row
    return int(row[0])


def _violations(conn: Connection, table: sql.Composable, field: FieldSpec) -> list[CheckResult]:
    col = column_name(field.name)
    results: list[CheckResult] = []

    def count_where(condition: sql.Composable) -> int:
        return _count(conn, sql.SQL("SELECT count(*) FROM {} WHERE {}").format(table, condition))

    if field.required:
        bad = count_where(sql.SQL("{} IS NULL").format(col))
        results.append(CheckResult(f"{field.name}:required", bad == 0, f"{bad} missing"))
    if field.enum is not None:
        if field.type in _NUMERIC_TYPES:
            # Compared as numbers, so 1.00 matches enum 1 whatever the column's decimal scale
            # (Codex P1 on #534).
            numbers = sql.SQL(", ").join(
                [sql.Literal(Decimal(str(v))) for v in field.enum if not isinstance(v, bool)]
            )
            condition = sql.SQL("{c} IS NOT NULL AND CAST({c} AS numeric) NOT IN ({v})").format(
                c=col, v=numbers
            )
        else:
            texts = sql.SQL(", ").join([sql.Literal(_enum_text(v)) for v in field.enum])
            condition = sql.SQL("{c} IS NOT NULL AND {c}::text NOT IN ({v})").format(c=col, v=texts)
        bad = count_where(condition)
        results.append(CheckResult(f"{field.name}:enum", bad == 0, f"{bad} not in the list"))
    if field.minimum is not None:
        bad = count_where(
            sql.SQL("{c} IS NOT NULL AND CAST({c} AS numeric) < {m}").format(
                c=col, m=sql.Literal(Decimal(str(field.minimum)))
            )
        )
        results.append(CheckResult(f"{field.name}:minimum", bad == 0, f"{bad} below the minimum"))
    if field.maximum is not None:
        bad = count_where(
            sql.SQL("{c} IS NOT NULL AND CAST({c} AS numeric) > {m}").format(
                c=col, m=sql.Literal(Decimal(str(field.maximum)))
            )
        )
        results.append(CheckResult(f"{field.name}:maximum", bad == 0, f"{bad} above the maximum"))
    if field.pattern is not None:
        # The register's patterns carry no anchors; XML Schema patterns match the whole value.
        wrapped = "^(?:" + field.pattern + ")$"
        bad = count_where(
            sql.SQL("{c} IS NOT NULL AND {c}::text !~ {p}").format(c=col, p=sql.Literal(wrapped))
        )
        results.append(CheckResult(f"{field.name}:pattern", bad == 0, f"{bad} not matching"))
    return results


def _row_change(new_count: int, live_count: int | None, limit: float | None) -> CheckResult:
    if limit is None:
        return CheckResult("row-change", True, "not checked for this source")
    if live_count is None:
        return CheckResult("row-change", True, "no live edition to compare with")
    if live_count == 0:
        return CheckResult("row-change", True, "the live edition is empty, so no baseline")
    # Decimal(str(limit)) keeps 0.2 exact, so exactly 20% passes and only more fails.
    allowed = Decimal(str(limit)) * live_count
    change = abs(new_count - live_count)
    return CheckResult(
        "row-change",
        change <= allowed,
        f"{live_count} rows before, {new_count} now (limit {limit:.0%})",
    )


def _run(conn: Connection, source: str, edition: int, record: SourceRecord) -> list[CheckResult]:
    table = qualified_table(source, edition)
    results: list[CheckResult] = []
    count = _count(conn, sql.SQL("SELECT count(*) FROM {}").format(table))
    results.append(
        CheckResult(
            "not-empty",
            count > 0 or record.empty_is_valid,
            f"{count} rows"
            if count
            else "no rows" + (" (allowed)" if record.empty_is_valid else ""),
        )
    )
    if record.fields is None:
        results.append(CheckResult("table-schema", False, "the register has no Table Schema"))
    else:
        present = {
            r[0]
            for r in conn.execute(
                "SELECT column_name FROM information_schema.columns "
                "WHERE table_schema = 'area' AND table_name = %s",
                (table_name(source, edition).as_string().strip('"'),),
            )
        }
        for field in record.fields:
            if field.name not in present:
                results.append(CheckResult(f"{field.name}:present", False, "column missing"))
                continue
            results.append(CheckResult(f"{field.name}:present", True, "present"))
            try:
                with conn.transaction():
                    results.extend(_violations(conn, table, field))
            except psycopg.Error as error:
                state = error.sqlstate or "unknown"
                results.append(
                    CheckResult(
                        f"{field.name}:constraints", False, f"could not run (SQLSTATE {state})"
                    )
                )
    live = conn.execute(
        "SELECT row_count FROM area.editions WHERE source = %s AND status = 'live'", (source,)
    ).fetchone()
    results.append(_row_change(count, None if live is None else live[0], record.row_change_limit))
    return results


def run_checks(
    conn: Connection, source: str, edition: int, record: SourceRecord
) -> list[CheckResult]:
    """Run every check on a candidate, store the results and fail the edition if any failed.

    A failed edition's table is dropped at once; its `editions` row (and its raw file) stay.
    """
    if record.id != source:
        raise ValueError("the register record is for a different source")
    with source_lock(conn, source):
        if _status(conn, source, edition) != "candidate":
            raise EditionStateError(f"edition {edition} of {source} is not a candidate")
        results = _run(conn, source, edition, record)
        failed = any(not r.passed for r in results)
        with conn.transaction():
            conn.execute(
                "UPDATE area.editions SET checks = %s, status = %s "
                "WHERE source = %s AND edition = %s",
                (
                    Jsonb(
                        [{"name": r.name, "passed": r.passed, "detail": r.detail} for r in results]
                    ),
                    "failed" if failed else "candidate",
                    source,
                    edition,
                ),
            )
            if failed:
                conn.execute(sql.SQL("DROP TABLE {}").format(qualified_table(source, edition)))
    return results
