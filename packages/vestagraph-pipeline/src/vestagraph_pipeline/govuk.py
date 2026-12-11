"""Find the current spreadsheet on a GOV.UK publication page (issue #526).

GOV.UK publishes the file under a new address each release, but the page's Content API answer
(`https://www.gov.uk/api/content/<page path>`, https://content-api.publishing.service.gov.uk/)
always lists the current attachments. This reads that answer and returns the one attachment
whose title matches. Zero or several matches, an answer of an unexpected shape, or a file that is
not on `assets.publishing.service.gov.uk` over https is a `FetchError`. An HTTP 404 on the page
passes through as `FetchNotFound`, unchanged.

Error messages never hold an address or a title.
"""

import json
import re
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlsplit

from vestagraph_pipeline.download import fetch_text
from vestagraph_pipeline.run import FetchError

_API = "https://www.gov.uk/api/content/"
_ASSET_HOST = "assets.publishing.service.gov.uk"
_MAX_BYTES = 2 * 1024 * 1024
_TIMEOUT = 60.0


@dataclass(frozen=True)
class Attachment:
    url: str
    title: str
    public_updated_at: str


def _unexpected() -> FetchError:
    return FetchError("the GOV.UK page answer has an unexpected shape")


def current_attachment(page_path: str, *, title_pattern: re.Pattern[str]) -> Attachment:
    """Return the one attachment on `page_path` whose title matches `title_pattern` (`search`)."""
    text = fetch_text(_API + page_path.lstrip("/"), max_bytes=_MAX_BYTES, timeout=_TIMEOUT)
    try:
        answer: Any = json.loads(text)
    except ValueError:
        raise _unexpected() from None
    if not isinstance(answer, dict):
        raise _unexpected()
    updated = answer.get("public_updated_at")
    details = answer.get("details")
    attachments = details.get("attachments") if isinstance(details, dict) else None
    if not isinstance(updated, str) or not isinstance(attachments, list):
        raise _unexpected()
    matches: list[tuple[str, str]] = []
    for item in attachments:
        if not isinstance(item, dict):
            raise _unexpected()
        title, url = item.get("title"), item.get("url")
        if not isinstance(title, str) or not title_pattern.search(title):
            continue  # an attachment we cannot name, or that is not the one asked for
        if not isinstance(url, str):
            raise _unexpected()  # a match with no address must not be skipped
        matches.append((title, url))
    if len(matches) != 1:
        raise FetchError(f"expected one matching attachment, found {len(matches)}")
    title, url = matches[0]
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.hostname != _ASSET_HOST:
        raise FetchError("the attachment is not on the GOV.UK asset host over https")
    return Attachment(url=url, title=title, public_updated_at=updated)
