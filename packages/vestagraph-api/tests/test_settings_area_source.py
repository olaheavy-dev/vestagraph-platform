"""The fail-closed guard: sample answers never reach the public by a missing or mistyped setting."""

from __future__ import annotations

from typing import Literal

import pytest
from pydantic import ValidationError
from vestagraph_api.settings import Settings


@pytest.fixture(autouse=True)
def _no_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("APP_ENV", "AREA_CHECK_OPEN", "AREA_DATA_SOURCE"):
        monkeypatch.delenv(name, raising=False)


def test_settings_production_open_with_sample_refused() -> None:
    with pytest.raises(ValidationError, match="AREA_DATA_SOURCE"):
        Settings(_env_file=None, app_env="production", area_check_open=True)


def test_settings_app_env_unset_open_with_sample_refused() -> None:
    with pytest.raises(ValidationError, match="AREA_DATA_SOURCE"):
        Settings(_env_file=None, area_check_open=True)


def test_settings_app_env_unset_from_environment_open_with_sample_refused(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AREA_CHECK_OPEN", "true")
    with pytest.raises(ValidationError, match="AREA_DATA_SOURCE"):
        Settings(_env_file=None)


@pytest.mark.parametrize("env", ["local", "test"])
def test_settings_local_open_with_sample_allowed(env: Literal["local", "test"]) -> None:
    settings = Settings(_env_file=None, app_env=env, area_check_open=True)
    assert settings.area_data_source == "sample"


def test_settings_production_closed_with_sample_allowed() -> None:
    settings = Settings(_env_file=None, app_env="production")
    assert settings.area_check_open is False


def test_settings_production_open_with_database_allowed() -> None:
    settings = Settings(
        _env_file=None, app_env="production", area_check_open=True, area_data_source="database"
    )
    assert settings.area_data_source == "database"


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("APP_ENV", "LOCAL"),
        ("APP_ENV", "Test"),
        ("APP_ENV", "staging"),
        ("APP_ENV", ""),
        ("AREA_DATA_SOURCE", "Sample"),
        ("AREA_DATA_SOURCE", "databse"),
        ("AREA_DATA_SOURCE", ""),
    ],
)
def test_settings_mistyped_value_open_refused(
    monkeypatch: pytest.MonkeyPatch, name: str, value: str
) -> None:
    monkeypatch.setenv("AREA_CHECK_OPEN", "true")
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv(name, value)
    with pytest.raises(ValidationError):
        Settings(_env_file=None)
