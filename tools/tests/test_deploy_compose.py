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


def test_compose_api_mounts_the_altcha_hmac_secret_as_a_file() -> None:
    # #507, infra #185: infra passes secrets only as files, so the API reads the bot-check key from
    # /run/secrets/altcha_hmac_secret (vestagraph_api.settings.SECRETS_DIR), never the environment.
    text = COMPOSE.read_text(encoding="utf-8")
    api = text.split("\n  api:\n", 1)[1].split("\n  web:\n", 1)[0]
    assert re.search(r"^    secrets:\n      - altcha_hmac_secret$", api, re.M)
    assert re.search(
        r"^secrets:\n  altcha_hmac_secret:\n    file: <SECRETS_DIR>/altcha_hmac_secret$", text, re.M
    )
    assert "ALTCHA_HMAC_SECRET" not in text
