"""Read the licence register (decisions 0061 and 0070, DA-05, DA-39, DA-40).

The register is `packages/fixtures/reference/source-register.json`; the fixture validator checks
it against its JSON Schema. This module only reads it and refuses a source that is not cleared.
A cleared source with a condition (0070) and no licence evidence is not cleared yet.
"""

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any


class SourceNotCleared(Exception):  # noqa: N818
    """A source may not be loaded: its register record is not cleared."""


@dataclass(frozen=True)
class FieldSpec:
    """One field of a record's Table Schema (the subset the checks read)."""

    name: str
    type: str
    required: bool = False
    enum: tuple[str | int | float | bool, ...] | None = None
    minimum: float | None = None
    maximum: float | None = None
    pattern: str | None = None


@dataclass(frozen=True)
class SourceRecord:
    id: str
    name: str
    status: str
    feature_switch: str
    cadence: str
    allowed_age: str
    big_source: bool
    empty_is_valid: bool
    row_change_limit: float | None  # None: no row-change check for this source (DA-46)
    fields: tuple[FieldSpec, ...] | None
    condition_unmet: bool = False


def _field(raw: dict[str, Any]) -> FieldSpec:
    constraints = raw.get("constraints", {})
    enum = constraints.get("enum")
    return FieldSpec(
        name=raw["name"],
        type=raw["type"],
        required=bool(constraints.get("required", False)),
        enum=tuple(enum) if enum is not None else None,
        minimum=constraints.get("minimum"),
        maximum=constraints.get("maximum"),
        pattern=constraints.get("pattern"),
    )


def _record(raw: dict[str, Any]) -> SourceRecord:
    decision = raw["statusDecision"] or {}
    schema = raw["tableSchema"]
    return SourceRecord(
        id=raw["id"],
        name=raw["name"],
        status=raw["status"],
        feature_switch=raw["featureSwitch"],
        cadence=raw["cadence"],
        allowed_age=raw["allowedAge"],
        big_source=raw["bigSource"],
        empty_is_valid=raw["emptyIsValid"],
        row_change_limit=None if raw["rowChangeLimit"] is None else float(raw["rowChangeLimit"]),
        fields=tuple(_field(f) for f in schema["fields"]) if schema is not None else None,
        condition_unmet=bool(decision.get("condition")) and raw["licenceEvidence"] is None,
    )


def load_register(path: Path) -> dict[str, SourceRecord]:
    """Every record, by source id. A duplicate id is an error."""
    data = json.loads(path.read_text(encoding="utf-8"))
    records: dict[str, SourceRecord] = {}
    for raw in data["sources"]:
        record = _record(raw)
        if record.id in records:
            raise ValueError(f"the register lists source {record.id} twice")
        records[record.id] = record
    return records


def require_cleared(record: SourceRecord) -> None:
    """Return if the source may be loaded; raise `SourceNotCleared` otherwise."""
    if record.status != "cleared":
        raise SourceNotCleared(f"source {record.id} is {record.status}, not cleared")
    if record.condition_unmet:
        raise SourceNotCleared(f"source {record.id} is cleared on a condition not yet met")
