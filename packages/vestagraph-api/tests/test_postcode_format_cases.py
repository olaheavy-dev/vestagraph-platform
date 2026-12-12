"""The API's FE-90 rule agrees with every worked case in the shared format fixture.

`packages/fixtures/test-cases/postcode-format.json` is also run by the web app's Vitest tests, so
the API's rule cannot drift from the box's rule. There is one copy of the rule, in the read package
(`vestagraph_area_read.postcodes`), which the API imports.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from vestagraph_area_read.postcodes import normalise_postcode

_CASES: list[dict[str, Any]] = json.loads(
    (
        Path(__file__).resolve().parents[2] / "fixtures" / "test-cases" / "postcode-format.json"
    ).read_text(encoding="utf-8")
)["cases"]


@pytest.mark.parametrize("case", _CASES, ids=[c["id"] for c in _CASES])
def test_normalise_postcode_each_shared_case_agrees(case: dict[str, Any]) -> None:
    expected = case["normalised"] if case["complete"] else None
    assert normalise_postcode(case["input"]) == expected
