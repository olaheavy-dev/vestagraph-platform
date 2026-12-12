"""Turns what each topic read into records in today's `postcodeAreaItem` shape (batch 3, R6).

What a record is made of (design, "What a real record is made of"):

- `status`: covered with entries is `recorded`; covered with none is `no-record-in-source`;
  otherwise the topic's gap (`not-covered` or `source-failed`). A topic whose value cannot be
  built from its inputs (an unknown crime category, a missing row count) is `source-failed`,
  never a gap that reads as clean (rule 7).
- `label`, `coverage`, `doesNotEstablish`, `level`, gap labels and the crime note: the wording file
  (never typed in code); a recorded label is the wording's `recordedLabel` plus ", " and the
  topic's own suffix (an area name or the data month).
- `level.areaName`: the topic's area name (the source's own name, else the join code).
- `value`, `sourceRecordId`: the topic module (inputs as published; counts by `vestagraph_area`).
- `source`: the register record's `name` and `sourceUrl`; `date` the edition's publisher date,
  else the day the edition was fetched (a source whose file carries no date), else, for a topic
  whose source has no live edition, the day of the check.
- `id`: `POSTCODE-AREA-TOPIC-N`, numbered from 1 within each topic, topics in the record schema's
  order: the same postcode and editions always give the same ids.

Values never hold a postcode except the record's own `postcode` and `id`, as today.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from datetime import date
from typing import Any

from vestagraph_area.records import InvalidAreaDataError

from vestagraph_area_read.reference import RegisterEntry
from vestagraph_area_read.topics import (
    Edition,
    Entry,
    Place,
    TopicModule,
    TopicRows,
    affordability,
    council_rent,
    council_tax,
    crime,
    deprivation_rank,
    flood_risk_postcode,
    transport_connectivity,
)

# The record schema's topic order (postcode-area.schema.json), for the topics with a module.
TOPIC_MODULES: tuple[TopicModule, ...] = (
    crime,
    deprivation_rank,
    transport_connectivity,
    council_tax,
    affordability,
    flood_risk_postcode,
    council_rent,
)
_BY_TOPIC: dict[str, TopicModule] = {module.RECORD_TOPIC: module for module in TOPIC_MODULES}
_ORDER = {module.RECORD_TOPIC: index for index, module in enumerate(TOPIC_MODULES)}
_NAMED_LEVELS = ("neighbourhood", "local-authority")
_FOUND = ("recorded", "no-record-in-source")


def _record_id(postcode: str, topic: str, number: int) -> str:
    return f"{postcode.replace(' ', '-')}-AREA-{topic.upper()}-{number}"


def _level(words: Mapping[str, Any], area_name: str | None) -> dict[str, Any]:
    level = dict(words["level"])
    if level["kind"] in _NAMED_LEVELS:
        if not area_name:
            raise ValueError("a neighbourhood or council level needs an area name")
        level["areaName"] = area_name
    return level


def _source(register: RegisterEntry, edition: Edition | None, checked_on: date) -> dict[str, Any]:
    on = checked_on if edition is None else edition.publisher_date or edition.fetched_on
    return {
        "origin": "official-dataset",
        "label": register.name,
        "date": on.isoformat(),
        "synthetic": False,
        "citationUrl": register.source_url,
    }


def _outcome(
    module: TopicModule, read: TopicRows, place: Place, edition: Edition | None
) -> tuple[str, list[Entry]]:
    if read.status != "covered":
        return read.status, []
    if edition is None:
        return "source-failed", []
    try:
        found = module.entries(read.rows, place, edition)
    except InvalidAreaDataError:
        # An input the topic cannot turn into a value (for example a crime category police.uk does
        # not publish): not known, never a gap that reads as nothing found.
        return "source-failed", []
    return ("recorded", found) if found else ("no-record-in-source", [])


def build_records(
    place: Place,
    topic_rows: Sequence[TopicRows],
    register: Mapping[str, RegisterEntry],
    editions: Mapping[str, Edition],
    wording: Mapping[str, Mapping[str, Any]],
    *,
    checked_on: date,
) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for read in sorted(topic_rows, key=lambda r: _ORDER[r.topic]):
        module = _BY_TOPIC[read.topic]
        words = wording[read.topic]
        edition = editions.get(read.source_id)
        status, found = _outcome(module, read, place, edition)
        area_name = module.area_name(place, read.rows)
        source = _source(register[read.source_id], edition, checked_on)
        note = None
        crime_found = read.topic == crime.RECORD_TOPIC and status in _FOUND
        if crime_found and crime.shows_note(read.rows):
            note = words["unlocatedNote"]

        if status == "recorded":
            shaped = [
                {
                    "label": words["recordedLabel"]
                    + (f", {entry.label_suffix}" if entry.label_suffix else ""),
                    "doesNotEstablish": words["doesNotEstablish"],
                    "value": entry.value,
                    "sourceRecordId": entry.source_record_id,
                }
                for entry in found
            ]
        else:
            gap = words["gapLabels"][status]
            shaped = [{"label": gap["label"], "doesNotEstablish": gap["doesNotEstablish"]}]

        for number, content in enumerate(shaped, start=1):
            record: dict[str, Any] = {
                "id": _record_id(place.postcode, read.topic, number),
                "postcode": place.postcode,
                "topic": read.topic,
                "status": status,
                "label": content["label"],
                "level": _level(words, area_name),
                "coverage": words["coverage"],
                "doesNotEstablish": content["doesNotEstablish"],
            }
            if note is not None:
                record["note"] = note
            if "value" in content:
                record["value"] = content["value"]
            record["sourceId"] = read.source_id
            if content.get("sourceRecordId"):
                record["sourceRecordId"] = content["sourceRecordId"]
            record["source"] = dict(source)
            records.append(record)
    return records
