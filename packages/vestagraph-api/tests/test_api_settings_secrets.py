"""The bot-check key read from a secret file (#507, infra #185).

Infra passes secrets to containers only as files (a Compose secret mounted under /run/secrets),
never in the environment, so the API reads `altcha_hmac_secret` from a file of that name. An
environment variable still takes priority, so local runs and the tests keep working
(https://docs.pydantic.dev/latest/concepts/pydantic_settings/#secrets).
"""

from __future__ import annotations

from pathlib import Path

import pytest
from pydantic import ValidationError
from vestagraph_api.settings import SECRETS_DIR, Settings, secrets_dir_if_present

KEY = "k" * 40


def test_settings_secret_file_reads_altcha_hmac_secret(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("ALTCHA_HMAC_SECRET", raising=False)
    (tmp_path / "altcha_hmac_secret").write_text(KEY + "\n", encoding="utf-8")

    settings = Settings(_secrets_dir=tmp_path)

    assert settings.altcha_hmac_secret is not None
    assert settings.altcha_hmac_secret.get_secret_value() == KEY


def test_settings_environment_variable_wins_over_secret_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "altcha_hmac_secret").write_text("f" * 40, encoding="utf-8")
    monkeypatch.setenv("ALTCHA_HMAC_SECRET", KEY)

    settings = Settings(_secrets_dir=tmp_path)

    assert settings.altcha_hmac_secret is not None
    assert settings.altcha_hmac_secret.get_secret_value() == KEY


def test_settings_short_secret_file_stops_the_app(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("ALTCHA_HMAC_SECRET", raising=False)
    (tmp_path / "altcha_hmac_secret").write_text("tiny-key-value", encoding="utf-8")

    with pytest.raises(ValidationError, match="altcha_hmac_secret") as caught:
        Settings(_secrets_dir=tmp_path)
    assert "tiny-key-value" not in str(caught.value)


def test_settings_empty_secret_file_is_unset(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("ALTCHA_HMAC_SECRET", raising=False)
    (tmp_path / "altcha_hmac_secret").write_text("\n", encoding="utf-8")

    assert Settings(_secrets_dir=tmp_path).altcha_hmac_secret is None


def test_settings_empty_environment_variable_hides_the_secret_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Why deploy/compose.yml must not name ALTCHA_HMAC_SECRET: an empty value still wins.
    (tmp_path / "altcha_hmac_secret").write_text(KEY, encoding="utf-8")
    monkeypatch.setenv("ALTCHA_HMAC_SECRET", "")

    assert Settings(_secrets_dir=tmp_path).altcha_hmac_secret is None


def test_secrets_dir_if_present_missing_folder_is_none(tmp_path: Path) -> None:
    # A missing folder only warns in pydantic-settings, and the tests turn warnings into errors, so
    # the folder is passed only where it exists (on the server, inside the container).
    assert secrets_dir_if_present(tmp_path / "absent") is None
    assert secrets_dir_if_present(tmp_path) == tmp_path


def test_secrets_dir_is_the_compose_default() -> None:
    assert Path("/run/secrets") == SECRETS_DIR
