"""The sample store: today's answers, from the fixture files (moved out of the API's area.py).

Every figure comes from ``vestagraph_area`` (the functions that make ``area-result.json``); nothing
is calculated here (AGENTS rule 2). A found answer quotes that postcode's records from
``postcode-area.json`` as they are.
"""

from __future__ import annotations

import json
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from vestagraph_area.area_check import check_postcode, council_code_of, postcode_result
from vestagraph_area.council_records import CouncilArea, read_council_area
from vestagraph_area.records import (
    PostcodeArea,
    Priority,
    Registry,
    read_postcode_area,
    read_registry,
    read_sample_priorities,
)
from vestagraph_area.sample_answer import sample_place, sample_sources

from vestagraph_area_read.store import AreaAnswer, Found, NotCovered, NotFound


@dataclass(frozen=True, slots=True)
class AreaData:
    """The data files, read once when the store is built."""

    registry: Registry
    area: PostcodeArea
    priorities: tuple[Priority, ...]
    raw_records: dict[str, list[dict[str, Any]]]
    councils: CouncilArea
    place_names: dict[str, str]
    source_ids: dict[str, str]


def load_area_data(fixtures_dir: Path) -> AreaData:
    data = fixtures_dir / "data"
    registry = read_registry(data / "pilot-topics.json")
    area = read_postcode_area(data / "postcode-area.json")
    priorities = read_sample_priorities(data / "sample-priorities.json", registry)
    document = json.loads((data / "postcode-area.json").read_text(encoding="utf-8"))
    raw_records: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for record in document["area"]:
        raw_records[record["postcode"]].append(record)
    councils = read_council_area(data / "council-area.json")
    place_names = {p["postcode"]: p["placeName"] for p in document["postcodes"]}
    sources = json.loads((data / "record-sources.json").read_text(encoding="utf-8"))["sources"]
    return AreaData(registry, area, priorities, dict(raw_records), councils, place_names, sources)


class SampleAreaStore:
    def __init__(self, fixtures_dir: Path) -> None:
        self.data = load_area_data(fixtures_dir)

    def check(self, typed: str) -> AreaAnswer:
        data = self.data
        lookup = check_postcode(data.area, typed)
        if lookup.state == "notFound":
            return NotFound()
        assert lookup.postcode is not None  # noqa: S101 - set whenever the state is not notFound
        assert lookup.nation is not None  # noqa: S101
        if lookup.state == "notCovered":
            match lookup.nation:
                case "wales" | "scotland" | "northern-ireland" as nation:
                    # The sample data holds no Crown dependency postcode, so no place to name.
                    return NotCovered(nation=nation)
                case _:
                    raise ValueError("the data holds a nation the contract does not name")
        records = data.raw_records.get(lookup.postcode, [])
        council_code = council_code_of(
            [r for r in data.area.records if r.postcode == lookup.postcode]
        )
        return Found(
            postcode=lookup.postcode,
            place=sample_place(data.place_names.get(lookup.postcode), council_code, data.councils),
            sources=list(sample_sources(records, data.source_ids)),
            result=postcode_result(
                data.registry, data.area, data.priorities, lookup.postcode, data.councils
            ),
            records=records,
        )
