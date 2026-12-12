"""What the database path needs from this package (batch 3, R7): one JSON record read through the
file reader's own checks, and the border decided by the caller."""

import pytest
from area_support import fixtures_directory
from vestagraph_area.area_check import postcode_result
from vestagraph_area.council_records import read_council_area
from vestagraph_area.records import (
    InvalidAreaDataError,
    area_record,
    read_postcode_area,
    read_registry,
    read_sample_priorities,
)


def test_area_record_reads_one_json_record_as_the_file_reader_does() -> None:
    record = area_record(
        {
            "id": "NB1-4XY-AREA-RADON-1",
            "postcode": "NB1 4XY",
            "topic": "radon",
            "status": "source-failed",
            "label": "Radon lookup failed; not known right now",
        }
    )
    assert (record.topic, record.status, record.value) == ("radon", "source-failed", None)
    with pytest.raises(InvalidAreaDataError, match="unknown status"):
        area_record({"id": "x", "postcode": "p", "topic": "radon", "status": "fine", "label": "l"})


def test_postcode_result_crosses_border_argument_is_the_callers_decision() -> None:
    """The database path decides the border from postcode-directory points and passes it in; the
    result carries exactly that."""
    fixtures = fixtures_directory()
    registry = read_registry(fixtures / "data" / "pilot-topics.json")
    area = read_postcode_area(fixtures / "data" / "postcode-area.json")
    priorities = read_sample_priorities(fixtures / "data" / "sample-priorities.json", registry)
    councils = read_council_area(fixtures / "data" / "council-area.json")
    answer = postcode_result(registry, area, priorities, "NB1 4XY", councils, crosses_border=True)
    assert answer["crossesBorder"] is True
