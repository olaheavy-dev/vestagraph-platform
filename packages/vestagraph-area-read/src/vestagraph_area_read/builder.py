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
- Place topics (`transport-stop`, `school`; 6C; `amenity`, 7C): a recorded label is the place's
  own name; the value adds the wording's `distanceMethod` and the kind's words (`kindLabel`, from
  the wording file's lists the module names); the source carries the register's `attribution`
  line (DA-49). A park measured to its outline carries the wording's `edgeDistanceMethod`
  instead (7C), and `measuredTo` says which: "postcode-centre" (a straight line to the place's
  point) or "nearest-edge" (a park measured to its outline), 7D. A recorded amenity record's
  `doesNotEstablish` is the wording's `doesNotEstablishBySubtype` entry for its subtype where
  there is one (places of worship).
- Amenity (7C): the topic is read once and split into one row set per subtype
  (`amenity.by_subtype`), so each subtype is its own category with its own outcome; a real
  postcode has no `childcare` row (DA-51). A subtype with no place inside the limit reads the
  wording's `subtypeLabel` with the subtype's name from the registry's `subtypeNames` ("No
  supermarket found in this source", 7D); the page adds the search distance (TOPIC-09).
  A place topic whose register record holds no attribution line is `source-failed`: never shown
  without its licence line. A place source that is late keeps its places as `stale`, with their
  distances, bars and place in the places-held count (DA-54, #668; before that, 6C left a late
  source's category out). A source not loaded or not live is still `source-failed`, and the page
  hides the count (rule 7). Every record of a late place source also carries `staleNote`: the
  wording's one short line with the source's name and the date of its data (DA-54), including
  the "No ... found in this source" gap of a late source that holds no place in range.
- `id`: `POSTCODE-AREA-TOPIC-N`, numbered from 1 within each topic, topics in the record schema's
  order: the same postcode and editions always give the same ids.

Values never hold a postcode except the record's own `postcode` and `id`, as today.
"""

from __future__ import annotations

from collections.abc import Collection, Mapping, Sequence
from datetime import date
from typing import Any

from vestagraph_area.records import InvalidAreaDataError, Registry

from vestagraph_area_read.reference import RegisterEntry
from vestagraph_area_read.topics import (
    Edition,
    Entry,
    Place,
    TopicModule,
    TopicRows,
    affordability,
    amenity,
    council_rent,
    council_tax,
    crime,
    deprivation_rank,
    flood_risk_postcode,
    school,
    transport_connectivity,
    transport_stop,
)
from vestagraph_area_read.topics.places import PLACE_TOPICS

# The record schema's topic order (postcode-area.schema.json), for the topics with a module;
# the place topics (6C) come last so the earlier modules keep their places (records are sorted
# into the schema's order when they are built).
TOPIC_MODULES: tuple[TopicModule, ...] = (
    crime,
    deprivation_rank,
    transport_connectivity,
    council_tax,
    affordability,
    flood_risk_postcode,
    council_rent,
    transport_stop,
    school,
    amenity,
)
_BY_TOPIC: dict[str, TopicModule] = {module.RECORD_TOPIC: module for module in TOPIC_MODULES}

# The record topics that have no module yet (batch 4 adds them, R12): each reads `source-failed`,
# never a gap that looks clean (rule 7), with its register source.
PENDING_SOURCES: dict[str, str] = {
    "school-inspection": "ofsted-inspections",
    "sold-price": "hmlr-price-paid",
    "planning": "planning-data",
    "green-space": "natural-england-green-space",
    "school-demand": "dfe-school-applications",
    "bus-departures": "bods-timetables",
    "broadband-coverage": "ofcom-connected-nations",
    "radon": "bgs-ukhsa-radon",
}
# The record schema's topic order (postcode-area.schema.json, the `topic` enum); a test checks it.
RECORD_TOPIC_ORDER: tuple[str, ...] = (
    "transport-stop",
    "school",
    "school-inspection",
    "crime",
    "sold-price",
    "amenity",
    "planning",
    "deprivation-rank",
    "transport-connectivity",
    "green-space",
    "council-tax",
    "affordability",
    "flood-risk-postcode",
    "school-demand",
    "bus-departures",
    "radon",
    "broadband-coverage",
    "council-rent",
)
_ORDER = {topic: index for index, topic in enumerate(RECORD_TOPIC_ORDER)}
_NAMED_LEVELS = ("neighbourhood", "local-authority")
_FOUND = ("recorded", "stale", "no-record-in-source")


def pending_topic_rows(registry: Registry) -> list[TopicRows]:
    """`source-failed` rows for every record topic a counted registry topic reads and no module
    serves yet, so each counted topic has a record. (Amenity, the one record topic told apart by
    subtype, has a module since 7C: `amenity.by_subtype` gives its rows.)"""
    rows: list[TopicRows] = []
    seen: set[str] = set()
    for topic in registry.topics:
        if not topic.counted:
            continue
        for record_topic in topic.record_topics:
            if record_topic in _BY_TOPIC or record_topic in seen:
                continue
            seen.add(record_topic)
            rows.append(TopicRows(record_topic, PENDING_SOURCES[record_topic], "source-failed"))
    return rows


def _record_id(postcode: str, topic: str, number: int) -> str:
    return f"{postcode.replace(' ', '-')}-AREA-{topic.upper()}-{number}"


def _level(words: Mapping[str, Any], area_name: str | None) -> dict[str, Any]:
    level = dict(words["level"])
    if level["kind"] in _NAMED_LEVELS:
        if not area_name:
            raise ValueError("a neighbourhood or council level needs an area name")
        level["areaName"] = area_name
    return level


def _source(
    register: RegisterEntry, edition: Edition | None, checked_on: date, topic: str
) -> dict[str, Any]:
    on = checked_on if edition is None else edition.publisher_date or edition.fetched_on
    source = {
        "origin": "official-dataset",
        "label": register.name,
        "date": on.isoformat(),
        "synthetic": False,
        "citationUrl": register.source_url,
    }
    if topic in PLACE_TOPICS and register.attribution is not None:
        source["attribution"] = register.attribution
    return source


# What a place's distance is measured to, by the wording key of its method (7D): a structural
# field the page reads, so a change to the method's words never changes what the page shows.
MEASURED_TO: dict[str, str] = {
    "distanceMethod": "postcode-centre",
    "edgeDistanceMethod": "nearest-edge",
}


def _place_value(entry: Entry, words: Mapping[str, Any]) -> dict[str, Any]:
    """A place's value with the wording's distance method, what it is measured to
    (`measuredTo`) and its kind's words."""
    value = {
        **entry.value,
        "distanceMethod": words[entry.method_words],
        "measuredTo": MEASURED_TO[entry.method_words],
    }
    if entry.kind_words:
        value["kindLabel"] = ", ".join(words[group][key] for group, key in entry.kind_words)
    return value


def _long_date(iso: str) -> str:
    on = date.fromisoformat(iso)
    return f"{on.day} {_MONTHS[on.month - 1]} {on.year}"


_MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]


def _stale_note(words: Mapping[str, Any], source: Mapping[str, Any]) -> str:
    """DA-54: the topic's one stale line, with the source's name and the date of its data."""
    template: str = words["staleNote"]
    return template.replace("{source}", source["label"]).replace(
        "{date}", _long_date(source["date"])
    )


def _gap_label(gap: Mapping[str, str], subtype: str | None, names: Mapping[str, str]) -> str:
    """A gap's label: the wording's `subtypeLabel` with the subtype's name where the wording has
    one and the subtype is named ("No park found in this source"), else its plain `label`."""
    template = gap.get("subtypeLabel")
    name = names.get(subtype) if subtype is not None else None
    if template is None or name is None:
        return gap["label"]
    return template.replace("{subtype}", name)


def _outcome(
    module: TopicModule | None, read: TopicRows, place: Place, edition: Edition | None
) -> tuple[str, list[Entry]]:
    if read.status != "covered":
        return read.status, []
    if edition is None or module is None:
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
    neighbourhood_name: str | None = None,
    late_sources: Collection[str] = (),
    subtype_names: Mapping[str, str] | None = None,
) -> list[dict[str, Any]]:
    """`late_sources` are the sources more than their allowed age past their last confirmation,
    worked out for this request (R8): a record of a late source that has a value is `stale`, and
    keeps it; a gap stays a gap (a `stale` record needs a value, rule 7). `subtype_names` is the
    registry's `subtypeNames`, which fills a gap's `subtypeLabel` (7D); without a name the gap
    keeps its plain `label`."""
    records: list[dict[str, Any]] = []
    numbers: dict[str, int] = {}
    split = [
        part
        for read in topic_rows
        for part in (
            amenity.by_subtype(read)
            if read.topic == amenity.RECORD_TOPIC and read.subtype is None
            else (read,)
        )
    ]
    for read in sorted(split, key=lambda r: _ORDER[r.topic]):
        module = _BY_TOPIC.get(read.topic)
        words = wording[read.topic]
        edition = editions.get(read.source_id)
        status, found = _outcome(module, read, place, edition)
        if read.topic in PLACE_TOPICS and status in ("recorded", "no-record-in-source"):
            attributed = register[read.source_id].attribution is not None
            if not attributed:
                status, found = "source-failed", []
        if status == "recorded" and read.source_id in late_sources:
            status = "stale"
        # A topic with no module yet has no rows to name an area from. The record schema needs a
        # name for a neighbourhood level, so it carries the LSOA's published name when the caller
        # has it (the deprivation read's), and the LSOA's code only as the last resort, as
        # deprivation rank's own fallback does.
        area_name = (
            neighbourhood_name or place.lsoa21
            if module is None
            else module.area_name(place, read.rows)
        )
        source = _source(register[read.source_id], edition, checked_on, read.topic)
        note = None
        stale_note = (
            _stale_note(words, source)
            if read.topic in PLACE_TOPICS and read.source_id in late_sources and status in _FOUND
            else None
        )
        crime_found = read.topic == crime.RECORD_TOPIC and status in _FOUND
        if crime_found and crime.shows_note(read.rows):
            note = words["unlocatedNote"]

        if status in ("recorded", "stale"):
            by_subtype = words.get("doesNotEstablishBySubtype", {})
            does_not_establish = by_subtype.get(read.subtype, words["doesNotEstablish"])
            shaped = [
                {
                    "label": entry.label
                    or words["recordedLabel"]
                    + (f", {entry.label_suffix}" if entry.label_suffix else ""),
                    "doesNotEstablish": does_not_establish,
                    "value": _place_value(entry, words)
                    if read.topic in PLACE_TOPICS
                    else entry.value,
                    "sourceRecordId": entry.source_record_id,
                }
                for entry in found
            ]
        else:
            gap = words["gapLabels"][status]
            shaped = [
                {
                    "label": _gap_label(gap, read.subtype, subtype_names or {}),
                    "doesNotEstablish": gap["doesNotEstablish"],
                }
            ]

        for content in shaped:
            number = numbers[read.topic] = numbers.get(read.topic, 0) + 1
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
            if read.subtype is not None:
                record["subtype"] = read.subtype
            if note is not None:
                record["note"] = note
            if stale_note is not None:
                record["staleNote"] = stale_note
            if "value" in content:
                record["value"] = content["value"]
            record["sourceId"] = read.source_id
            if content.get("sourceRecordId"):
                record["sourceRecordId"] = content["sourceRecordId"]
            record["source"] = dict(source)
            records.append(record)
    return records
