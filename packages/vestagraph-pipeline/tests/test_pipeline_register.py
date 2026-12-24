import json
from pathlib import Path

import pytest
from vestagraph_pipeline.register import SourceNotCleared, load_register, require_cleared

REGISTER = Path(__file__).parents[2] / "fixtures" / "reference" / "source-register.json"


def _write(tmp_path: Path, **changes: object) -> Path:
    record = {
        "id": "test-source",
        "name": "Test",
        "status": "cleared",
        "featureSwitch": "source:test-source",
        "cadence": "monthly",
        "allowedAge": "P45D",
        "bigSource": False,
        "emptyIsValid": False,
        "rowChangeLimit": 0.2,
        "statusDecision": None,
        "licenceEvidence": None,
        "tableSchema": {
            "fields": [
                {"name": "n", "type": "integer", "constraints": {"required": True, "minimum": 1}}
            ]
        },
    } | changes
    path = tmp_path / "register.json"
    path.write_text(json.dumps({"sources": [record]}))
    return path


def test_load_register_real_file_every_source_has_own_switch() -> None:
    records = load_register(REGISTER)
    assert len(records) >= 30
    assert all(r.feature_switch == f"source:{r.id}" for r in records.values())


def test_load_register_real_file_cleared_and_open_statuses() -> None:
    records = load_register(REGISTER)
    require_cleared(records["police-uk-crime"])
    require_cleared(records["epc-register"])  # cleared 14 Dec 2026 (DA-50), limited to the lookup
    require_cleared(records["commons-library-msoa-names"])  # cleared 24 Dec 2026 (DA-57)
    with pytest.raises(SourceNotCleared):
        require_cleared(records["natural-england-green-space"])  # open: no OGL-only layer
    with pytest.raises(SourceNotCleared, match="blocked"):
        require_cleared(records["defra-air-quality"])  # dropped for the MVP (DA-50)


def test_load_register_conditional_source_open_until_evidence() -> None:
    record = load_register(REGISTER)["natural-england-green-space"]
    assert record.status == "open"
    with pytest.raises(SourceNotCleared):
        require_cleared(record)


def test_load_register_table_schema_fields_read(tmp_path: Path) -> None:
    (record,) = load_register(_write(tmp_path)).values()
    assert record.fields is not None
    assert record.fields[0].required is True
    assert record.fields[0].minimum == 1


def test_load_register_duplicate_id_rejected(tmp_path: Path) -> None:
    path = _write(tmp_path)
    data = json.loads(path.read_text())
    data["sources"].append(data["sources"][0])
    path.write_text(json.dumps(data))
    with pytest.raises(ValueError, match="twice"):
        load_register(path)


def test_require_cleared_cleared_with_unmet_condition_raises(tmp_path: Path) -> None:
    path = _write(tmp_path, statusDecision={"condition": "find the licence"})
    (record,) = load_register(path).values()
    with pytest.raises(SourceNotCleared, match="condition"):
        require_cleared(record)


def test_require_cleared_cleared_with_evidence_returns(tmp_path: Path) -> None:
    path = _write(
        tmp_path,
        statusDecision={"condition": "find the licence"},
        licenceEvidence={"publisherUrl": "x", "dateRead": "2026-12-08", "quotedLicenceLine": "y"},
    )
    (record,) = load_register(path).values()
    require_cleared(record)


@pytest.mark.parametrize("status", ["open", "blocked"])
def test_require_cleared_not_cleared_raises(tmp_path: Path, status: str) -> None:
    (record,) = load_register(_write(tmp_path, status=status)).values()
    with pytest.raises(SourceNotCleared, match=status):
        require_cleared(record)
