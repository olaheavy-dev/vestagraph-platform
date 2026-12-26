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


def test_compose_api_mounts_the_reader_secret_as_a_file() -> None:
    # #733, infra#236: the read-only role's pooled connection string reaches the API only as the
    # secret file /run/secrets/area_reader_database_url, never the environment or the repository.
    text = COMPOSE.read_text(encoding="utf-8")
    api = text.split("\n  api:\n", 1)[1].split("\n  web:\n", 1)[0]
    assert re.search(
        r"^    secrets:\n      - altcha_hmac_secret\n      - area_reader_database_url$", api, re.M
    )
    mount_pattern = (
        r"^  area_reader_database_url:\n    file: <SECRETS_DIR>/area_reader_database_url$"
    )
    assert re.search(mount_pattern, text, re.M)
    assert "AREA_READER_DATABASE_URL" not in text


def test_compose_api_reads_the_state_file_from_a_read_only_folder() -> None:
    # infra#236: the state file sits in a folder bound read-only into the API; the host folder is
    # never created by Compose, and the area check is not opened or switched to the database here.
    text = COMPOSE.read_text(encoding="utf-8")
    api = text.split("\n  api:\n", 1)[1].split("\n  web:\n", 1)[0]
    assert _setting("DATA_STATE_FILE") == "/var/lib/vestagraph/source-state.json"
    assert re.search(
        r"^      - type: bind\n        source: <STATE_DIR>\n        target: /var/lib/vestagraph\n"
        r"        read_only: true\n        bind:\n          create_host_path: false$",
        api,
        re.M,
    )
    assert not re.search(r"^\s+AREA_DATA_SOURCE:", text, re.M)
    assert not re.search(r"^\s+AREA_CHECK_OPEN:", text, re.M)
