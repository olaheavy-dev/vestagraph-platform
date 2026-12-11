"""The header and source stamps of a sample answer (design, "What the sample path writes").

The database path writes the same two fields from the postcode directory and the live editions;
these two functions write them from the sample data so both paths keep one contract. Nothing
here is a figure: names and dates are quoted from the data files as they are.
"""

from collections.abc import Mapping, Sequence
from typing import Any

from vestagraph_area.council_records import CouncilArea


def sample_place(
    place_name: str | None, council_code: str | None, councils: CouncilArea
) -> dict[str, Any]:
    """``found.place``: the sample's own place name and the council its council-rent record names.

    The council is ``None`` when the postcode has no council code, or when the code is not in the
    council data: it is never guessed from the place name.
    """
    council = next((c for c in councils.councils if c.code == council_code), None)
    return {
        "name": place_name,
        "council": None if council is None else {"code": council.code, "name": council.name},
    }


def sample_sources(
    records: Sequence[Mapping[str, Any]], source_ids: Mapping[str, str]
) -> list[dict[str, Any]]:
    """``found.sources``: one entry per source the records use, sorted by source id.

    ``source_ids`` maps a record topic to its source (``record-sources.json``). A sample is never
    fetched, so ``confirmedOn`` and ``freshness`` are ``None`` (``None`` never reads as fresh).
    A source whose records all failed is ``unavailable`` with no edition date (rule 7: a failed
    source is never shown as a cached one).
    When a source's records carry different dates, the latest is the edition date (dates are
    ``YYYY-MM`` or ``YYYY-MM-DD``, so they compare as text).
    """
    latest: dict[str, str] = {}
    failed: dict[str, bool] = {}
    for record in records:
        source_id = source_ids[record["topic"]]
        failed[source_id] = failed.get(source_id, True) and record["status"] == "source-failed"
        if record["status"] == "source-failed":
            continue  # a failed record's date never becomes the source's edition date
        date: str = record["source"]["date"]
        if source_id not in latest or date > latest[source_id]:
            latest[source_id] = date
    return [
        {
            "sourceId": source_id,
            "provenance": "unavailable" if failed[source_id] else "cached",
            "editionDate": latest.get(source_id),
            "confirmedOn": None,
            "freshness": None,
        }
        for source_id in sorted(failed)
    ]
