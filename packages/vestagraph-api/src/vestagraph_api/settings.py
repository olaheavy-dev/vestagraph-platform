"""Settings from the environment (and .env locally), then /run/secrets files; read once per process.

Names are the upper-case field names with no prefix (APP_ENV, LOG_LEVEL, VESTAGRAPH_COMMIT, ...).
From the founder's house-template-fastapi v0.11.1, without the database, storage and model settings.
"""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import Literal, Self

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Where Compose mounts secrets as files: infra passes secrets only this way, never in the
# environment (#507, infra #185). A secret file is named after its setting, for example
# /run/secrets/altcha_hmac_secret.
SECRETS_DIR = Path("/run/secrets")


def secrets_dir_if_present(path: Path) -> Path | None:
    """The folder, or None where it does not exist (local runs and tests): pydantic-settings only
    warns about a missing folder, and the tests turn warnings into errors."""
    return path if path.is_dir() else None


class Settings(BaseSettings):
    # ENV_FILE="" turns the file off: the tests set it before any app code loads, so a
    # developer's .env (real keys included) never reaches them (tests/conftest.py does this).
    # hide_input_in_errors: a validation error must never echo the raw input, which may hold a key.
    model_config = SettingsConfigDict(
        env_file=os.environ.get("ENV_FILE", ".env") or None,
        extra="ignore",
        frozen=True,
        hide_input_in_errors=True,
        # Secret files are read after the environment and a .env file, which win over them
        # (https://docs.pydantic.dev/latest/concepts/pydantic_settings/#secrets).
        secrets_dir=secrets_dir_if_present(SECRETS_DIR),
    )

    app_env: Literal["local", "test", "production"] = "local"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    # JSON logs in production; readable console logs everywhere else.
    log_json: bool = False
    # Largest request body the API reads, in bytes; larger ones get a 413 (16 KiB).
    max_request_bytes: int = Field(default=16_384, gt=0)
    # The commit the image was built from, shown by /healthz; set by the release build.
    vestagraph_commit: str = "unknown"
    # Where the fixture data lives; the default is the repository's packages/fixtures.
    fixtures_dir: Path = Path(__file__).resolve().parents[3] / "fixtures"
    # The area check answers 503 while off. Only the founder turns it on, together with the
    # Privacy notice that covers typed postcodes (decision 0014); the launch guard never does.
    area_check_open: bool = False
    # Where the area answers come from: the synthetic fixture files, or the live editions in the
    # database. Sample answers must never reach the public: see _sample_answers_stay_local.
    area_data_source: Literal["sample", "database"] = "sample"
    # The read-only database role's connection string (`vestagraph_area_reader`), for the database
    # source; on the server the secret file /run/secrets/area_reader_database_url, never in the
    # environment or the repository. Empty means unset. hide_input_in_errors keeps it out of any
    # error.
    area_reader_database_url: SecretStr | None = None
    # The pipeline's state file (`write_state_file`): each source's state, live edition and last
    # confirmation. The database source reads it for every request and never reads the states from
    # the database (the reader role cannot). Unset or unreadable, no source can be shown as
    # confirmed, so every topic reads "Not known right now" (rule 7).
    data_state_file: Path | None = None
    # Report a problem (BE-50) answers 503 on both routes while off, or while the secret below is
    # unset. Only the founder turns it on, together with the Privacy notice sections that cover it.
    report_problem_open: bool = False
    # The key that signs the bot-check challenges (ALTCHA); on the server it is the secret file
    # /run/secrets/altcha_hmac_secret (deploy/compose.yml), never in the repository. At least
    # 32 characters; shorter stops the app at start. An empty value (or an empty file) means
    # unset. An empty ALTCHA_HMAC_SECRET in the environment still wins over the file and leaves
    # the key unset, so the deploy file must not name it. hide_input_in_errors keeps it out of
    # the error.
    altcha_hmac_secret: SecretStr | None = Field(default=None, min_length=32)
    # The overall cap for the whole site: at most this many reports in any window (the API never
    # sees a person's address, so per-person limiting is Cloudflare's /api/ rule, infra D9).
    report_problem_limit: int = Field(default=60, gt=0)
    report_problem_window_seconds: int = Field(default=3600, gt=0)
    # The bot check's work (PBKDF2 iterations). Only tests lower it; a proof of any other cost is
    # refused, so a client cannot choose cheaper work.
    report_problem_cost: int = Field(default=5000, gt=0)
    # Interactive API docs at /docs. Unset means on everywhere except production. The schema at
    # /openapi.json stays on in every environment.
    docs_enabled: bool | None = None

    # Browser origins allowed to call the API (CORS), e.g. ["https://app.example.com"]. Empty
    # means none: same-origin and server-to-server calls only.
    cors_origins: list[str] = []
    # Host headers the API answers to, e.g. ["api.example.com"]; ["*"] accepts any.
    allowed_hosts: list[str] = ["*"]

    @field_validator("altcha_hmac_secret", "area_reader_database_url", mode="before")
    @classmethod
    def _empty_secret_is_unset(cls, value: object) -> object:
        return None if value == "" else value

    @model_validator(mode="after")
    def _sample_answers_stay_local(self) -> Self:
        """Fail closed: an open area check on sample data needs APP_ENV set to local or test.

        An unset APP_ENV counts as production here, although the field's default is "local".
        """
        explicit_env = "app_env" in self.model_fields_set
        if (
            self.area_check_open
            and self.area_data_source == "sample"
            and not (explicit_env and self.app_env in ("local", "test"))
        ):
            raise ValueError(
                "AREA_CHECK_OPEN with AREA_DATA_SOURCE=sample needs APP_ENV to be set to "
                "local or test; set AREA_DATA_SOURCE=database or keep the area check closed"
            )
        return self

    @field_validator("cors_origins")
    @classmethod
    def _no_wildcard_origin(cls, origins: list[str]) -> list[str]:
        if "*" in origins:
            raise ValueError("CORS_ORIGINS must list origins one by one, never '*'")
        return origins

    @property
    def docs_on(self) -> bool:
        return self.app_env != "production" if self.docs_enabled is None else self.docs_enabled


@lru_cache
def get_settings() -> Settings:
    return Settings()
