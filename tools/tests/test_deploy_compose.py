"""Checks on deploy/compose.yml that no other test covers (#86).

The web service calls the API by its Compose service name, and the API rejects (HTTP 400) any
`Host` that is not in its `ALLOWED_HOSTS` (TrustedHostMiddleware, vestagraph_api.main). Standard
library only: the two settings are read as lines, not with a YAML parser.
"""

import json
import re
from pathlib import Path
from urllib.parse import urlsplit

COMPOSE = Path(__file__).parents[2] / "deploy" / "compose.yml"


def _setting(name: str) -> str:
    match = re.search(rf"^\s+{name}:\s*(.+?)\s*$", COMPOSE.read_text(encoding="utf-8"), re.M)
    assert match, f"{name} is not set in deploy/compose.yml"
    return match.group(1)


def test_compose_web_api_base_url_host_is_allowed_by_the_api() -> None:
    api_host = urlsplit(_setting("API_BASE_URL")).hostname
    allowed_hosts = json.loads(_setting("ALLOWED_HOSTS").strip("'"))
    assert api_host in allowed_hosts
