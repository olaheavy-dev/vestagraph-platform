"""The read-only role's connection string (batch 3, R7): a secret file, never printed, and the
default source stays the sample files (the live server is switched later, by the founder)."""

from __future__ import annotations

from pathlib import Path

import pytest
from vestagraph_api.settings import Settings

URL = "postgresql://vestagraph_area_reader:s3cret-pw@db.invalid/vestagraph"


@pytest.fixture(autouse=True)
def _no_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("APP_ENV", "AREA_CHECK_OPEN", "AREA_DATA_SOURCE", "AREA_READER_DATABASE_URL"):
        monkeypatch.delenv(name, raising=False)


def test_settings_default_source_is_sample_without_a_connection_string() -> None:
    settings = Settings(_env_file=None)
    assert settings.area_data_source == "sample"
    assert settings.area_reader_database_url is None


def test_settings_secret_file_reads_area_reader_database_url(tmp_path: Path) -> None:
    (tmp_path / "area_reader_database_url").write_text(URL + "\n", encoding="utf-8")
    settings = Settings(_env_file=None, _secrets_dir=tmp_path)
    assert settings.area_reader_database_url is not None
    assert settings.area_reader_database_url.get_secret_value() == URL


def test_settings_empty_area_reader_database_url_is_unset(tmp_path: Path) -> None:
    (tmp_path / "area_reader_database_url").write_text("", encoding="utf-8")
    assert Settings(_env_file=None, _secrets_dir=tmp_path).area_reader_database_url is None


def test_settings_area_reader_database_url_never_printed(tmp_path: Path) -> None:
    (tmp_path / "area_reader_database_url").write_text(URL, encoding="utf-8")
    settings = Settings(_env_file=None, _secrets_dir=tmp_path)
    assert "s3cret-pw" not in repr(settings)
    assert "s3cret-pw" not in str(settings)
