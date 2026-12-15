"""The bundled reference files the record builder reads (batch 3, R6), each checked by its schema
in `packages/fixtures/schema/` (`make validate`):

- `source-register.json`: a record's `source.label` (the register's `name`), `citationUrl`
  (`sourceUrl`) and, for the place topics, `attribution` (the register's own line, 6C);
- `area-record-wording.json`: every fixed word a record carries (never typed in code);
- `police-force-areas.json`: ONS police force area codes to police.uk force ids, built from the
  two publishers' own lists. A code in its `unmatched` list, or in neither, is unknown.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import timedelta
from pathlib import Path
from typing import Any

from vestagraph_area.records import Priority, Registry, read_registry, read_sample_priorities

from vestagraph_area_read.state import parse_allowed_age


@dataclass(frozen=True, slots=True)
class RegisterEntry:
    source_id: str
    name: str
    source_url: str
    # How long a confirmation stays good (the register's `allowedAge`); None when it cannot be
    # read, which makes the source late (R8), never fresh.
    allowed_age: timedelta | None = None
    # The licence's attribution line exactly as the register records it; None when it records
    # none (a place topic is then never shown, 6C).
    attribution: str | None = None


def _read(path: Path) -> dict[str, Any]:
    document: dict[str, Any] = json.loads(path.read_text("utf-8"))
    return document


def read_register(path: Path) -> dict[str, RegisterEntry]:
    return {
        source["id"]: RegisterEntry(
            source["id"],
            source["name"],
            source["sourceUrl"],
            parse_allowed_age(source["allowedAge"]),
            source["attribution"],
        )
        for source in _read(path)["sources"]
    }


def read_wording(path: Path) -> dict[str, dict[str, Any]]:
    topics: dict[str, dict[str, Any]] = _read(path)["topics"]
    return topics


def read_police_force_areas(path: Path) -> dict[str, str]:
    """ONS PFA code -> police.uk force id, for the matched rows only."""
    mapping: dict[str, str] = {}
    for row in _read(path)["forces"]:
        if row["pfaCode"] in mapping:
            raise ValueError("a police force area code is listed twice")
        mapping[row["pfaCode"]] = row["policeUkId"]
    return mapping


@dataclass(frozen=True, slots=True)
class AreaReference:
    """Everything the database store reads from the bundled files, once at start-up: the source
    register, the wording, the police force areas, and the topic registry and priorities that
    `vestagraph_area.postcode_result` needs (design, "Registry and priorities")."""

    register: dict[str, RegisterEntry]
    wording: dict[str, dict[str, Any]]
    police_force_areas: dict[str, str]
    registry: Registry
    priorities: tuple[Priority, ...]


def load_reference(fixtures_dir: Path) -> AreaReference:
    """Read the bundled reference files from the fixtures folder (`reference/` and `data/`)."""
    reference = fixtures_dir / "reference"
    data = fixtures_dir / "data"
    registry = read_registry(data / "pilot-topics.json")
    return AreaReference(
        register=read_register(reference / "source-register.json"),
        wording=read_wording(reference / "area-record-wording.json"),
        police_force_areas=read_police_force_areas(reference / "police-force-areas.json"),
        registry=registry,
        priorities=read_sample_priorities(data / "sample-priorities.json", registry),
    )
