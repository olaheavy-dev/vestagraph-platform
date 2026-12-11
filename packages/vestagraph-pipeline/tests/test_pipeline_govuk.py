"""The GOV.UK attachment lookup (issue #526, Task 2). The Content API answer is faked."""

from __future__ import annotations

import json
import re
from typing import Any

import pytest
from vestagraph_pipeline import govuk
from vestagraph_pipeline.download import FetchNotFound
from vestagraph_pipeline.govuk import Attachment, attachments, current_attachment
from vestagraph_pipeline.run import FetchError

HOST = "https://assets.publishing.service.gov.uk"
PATTERN = re.compile(r"Rents? table", re.IGNORECASE)


def answer(
    *attachments: dict[str, Any], updated: str | None = "2026-03-05T09:30:00.000+00:00"
) -> str:
    body: dict[str, Any] = {"details": {"attachments": list(attachments)}}
    if updated is not None:
        body["public_updated_at"] = updated
    return json.dumps(body)


def attachment(title: str, url: str = f"{HOST}/media/abc/table.xlsx") -> dict[str, Any]:
    return {"title": title, "url": url, "content_type": "application/vnd.ms-excel"}


def fake_fetch(monkeypatch: pytest.MonkeyPatch, text: str) -> list[str]:
    seen: list[str] = []

    def fetch(url: str, *, max_bytes: int, timeout: float) -> str:
        seen.append(url)
        assert max_bytes == 2 * 1024 * 1024
        assert timeout == 60
        return text

    monkeypatch.setattr(govuk, "fetch_text", fetch)
    return seen


def test_current_attachment_one_match_returns_it(monkeypatch: pytest.MonkeyPatch) -> None:
    seen = fake_fetch(monkeypatch, answer(attachment("Rents table 2026"), attachment("Guide")))
    result = current_attachment("government/statistics/x", title_pattern=PATTERN)
    assert result == Attachment(
        url=f"{HOST}/media/abc/table.xlsx",
        title="Rents table 2026",
        public_updated_at="2026-03-05T09:30:00.000+00:00",
    )
    assert seen == ["https://www.gov.uk/api/content/government/statistics/x"]


def test_current_attachment_two_matches_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_fetch(monkeypatch, answer(attachment("Rents table A"), attachment("Rent table B")))
    with pytest.raises(FetchError):
        current_attachment("p", title_pattern=PATTERN)


def test_current_attachment_no_match_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_fetch(monkeypatch, answer(attachment("Guide")))
    with pytest.raises(FetchError):
        current_attachment("p", title_pattern=PATTERN)


@pytest.mark.parametrize(
    "url",
    [
        "https://example.invalid/media/abc/table.xlsx",
        "http://assets.publishing.service.gov.uk/media/abc/table.xlsx",
        "https://assets.publishing.service.gov.uk.evil.invalid/table.xlsx",
    ],
)
def test_current_attachment_other_host_fails(monkeypatch: pytest.MonkeyPatch, url: str) -> None:
    fake_fetch(monkeypatch, answer(attachment("Rents table", url)))
    with pytest.raises(FetchError) as error:
        current_attachment("p", title_pattern=PATTERN)
    assert "evil" not in str(error.value)


@pytest.mark.parametrize(
    "text",
    ["not json", "[]", "{}", json.dumps({"details": {"attachments": "x"}}), answer(updated=None)],
)
def test_current_attachment_unexpected_shape_fails(
    monkeypatch: pytest.MonkeyPatch, text: str
) -> None:
    fake_fetch(monkeypatch, text)
    with pytest.raises(FetchError):
        current_attachment("p", title_pattern=PATTERN)


def test_current_attachment_attachment_without_url_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_fetch(monkeypatch, answer({"title": "Rents table"}))
    with pytest.raises(FetchError):
        current_attachment("p", title_pattern=PATTERN)


def test_current_attachment_404_propagates_fetch_not_found(monkeypatch: pytest.MonkeyPatch) -> None:
    def fetch(url: str, *, max_bytes: int, timeout: float) -> str:
        raise FetchNotFound("the download was not found")

    monkeypatch.setattr(govuk, "fetch_text", fetch)
    with pytest.raises(FetchNotFound):
        current_attachment("p", title_pattern=PATTERN)


def test_current_attachment_match_without_url_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_fetch(monkeypatch, answer(attachment("Rents table A"), {"title": "Rents table B"}))
    with pytest.raises(FetchError):
        current_attachment("p", title_pattern=PATTERN)


def test_attachments_several_matches_are_all_returned(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_fetch(
        monkeypatch,
        answer(attachment("Rents table 2025"), attachment("Guide"), attachment("Rents table 2026")),
    )
    found = attachments("p", title_pattern=PATTERN)
    assert [item.title for item in found] == ["Rents table 2025", "Rents table 2026"]
    assert found[0].public_updated_at == "2026-03-05T09:30:00.000+00:00"


def test_attachments_no_match_is_empty(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_fetch(monkeypatch, answer(attachment("Guide")))
    assert attachments("p", title_pattern=PATTERN) == []


def test_attachments_other_host_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_fetch(monkeypatch, answer(attachment("Rents table", "https://example.invalid/a.xlsx")))
    with pytest.raises(FetchError):
        attachments("p", title_pattern=PATTERN)
