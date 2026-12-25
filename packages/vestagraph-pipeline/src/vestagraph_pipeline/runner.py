"""The first-load runner: `migrate` and `load <source-id>` (R10 runner, DA-59).

`migrate` creates the `area` schema if it is missing (the migrations need it and do not create
it) and runs Alembic to head. `load` fetches one source with its adapter and calls `run_source`
(raw store, tidy, checks, numbered edition, live switch).

No secret is ever printed: a message names a missing setting, never a value, and an unexpected
error is shown as its class name only (the text could hold the connection string).
"""

import os
import sys
from collections.abc import Callable, Mapping
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
from botocore.exceptions import ClientError
from sqlalchemy.engine import make_url

from vestagraph_pipeline.db import engine_from_url
from vestagraph_pipeline.migrate import upgrade
from vestagraph_pipeline.raw_store import LocalRawStore, R2RawStore, RawStore
from vestagraph_pipeline.register import SourceNotCleared, SourceRecord, require_cleared
from vestagraph_pipeline.run import Adapter, run_source
from vestagraph_pipeline.sources.dfe_schools import DfeSchoolsAdapter
from vestagraph_pipeline.sources.dft_connectivity import DftConnectivityAdapter
from vestagraph_pipeline.sources.ea_flood_risk_postcode import EaFloodRiskPostcodeAdapter
from vestagraph_pipeline.sources.iod_2025 import IodAdapter
from vestagraph_pipeline.sources.mhclg_council_tax import MhclgCouncilTaxAdapter
from vestagraph_pipeline.sources.naptan_stops import NaptanStopsAdapter
from vestagraph_pipeline.sources.ons_affordability import OnsAffordabilityAdapter
from vestagraph_pipeline.sources.ons_postcode_directory import OnsPostcodeDirectory
from vestagraph_pipeline.sources.ons_private_rents import OnsPrivateRentsAdapter
from vestagraph_pipeline.sources.openstreetmap_england import TOKEN_FILE_ENV, OpenStreetMapAdapter
from vestagraph_pipeline.sources.police_uk_changelog import PoliceUkChangelogAdapter
from vestagraph_pipeline.sources.police_uk_crime import PoliceUkCrimeAdapter

# An adapter factory takes the database URL in psycopg form (only the OpenStreetMap adapter uses
# it, for its own connection) and returns the adapter, or raises `MissingSettingError`.
AdapterFactory = Callable[[str], Adapter]

EXIT_FAILED = 1
EXIT_REFUSED = 2

# The planned first-load order (DA-59): the postcode directory first (the area check needs it
# before anything else), then the batch 2 sources, then NaPTAN stops, DfE schools and
# OpenStreetMap places (batches 6 and 7). Within batch 2 the small spreadsheet sources come
# first, the police.uk changelog before the crime file it describes, and the larger downloads
# last.
FIRST_LOAD_ORDER: tuple[str, ...] = (
    "ons-postcode-directory",
    "ea-flood-risk-postcode",
    "mhclg-council-tax",
    "ons-affordability",
    "ons-private-rents",
    "indices-of-deprivation-2025",
    "dft-connectivity",
    "police-uk-changelog",
    "police-uk-crime",
    "naptan-stops",
    "dfe-schools",
    "openstreetmap-england",
)


class MissingSettingError(Exception):
    """A setting the source needs is not in the environment. The message names the setting."""

    def __init__(self, name: str) -> None:
        super().__init__(f"{name} is not set")
        self.name = name


def _openstreetmap(url: str) -> Adapter:
    if not os.environ.get(TOKEN_FILE_ENV):
        raise MissingSettingError(TOKEN_FILE_ENV)

    def connect() -> psycopg.Connection[Any]:
        return psycopg.connect(url, autocommit=True)

    return OpenStreetMapAdapter(connect)


def default_adapters() -> dict[str, AdapterFactory]:
    """Register source id to adapter factory, in the first-load order."""
    return {
        "ons-postcode-directory": lambda _url: OnsPostcodeDirectory(),
        "ea-flood-risk-postcode": lambda _url: EaFloodRiskPostcodeAdapter(),
        "mhclg-council-tax": lambda _url: MhclgCouncilTaxAdapter(),
        "ons-affordability": lambda _url: OnsAffordabilityAdapter(),
        "ons-private-rents": lambda _url: OnsPrivateRentsAdapter(),
        "indices-of-deprivation-2025": lambda _url: IodAdapter(),
        "dft-connectivity": lambda _url: DftConnectivityAdapter(),
        "police-uk-changelog": lambda _url: PoliceUkChangelogAdapter(),
        "police-uk-crime": lambda _url: PoliceUkCrimeAdapter(),
        "naptan-stops": lambda _url: NaptanStopsAdapter(),
        "dfe-schools": lambda _url: DfeSchoolsAdapter(),
        "openstreetmap-england": _openstreetmap,
    }


def _say(stream: Any, message: str) -> None:
    stream.write(message + "\n")


def _psycopg_url(url: str) -> str:
    return make_url(url).set(drivername="postgresql").render_as_string(hide_password=False)


def _describe_error(error: BaseException) -> str:
    """The error's class and, where it is safe, its code. Never the message: it could hold a URL.

    A SQLAlchemy error wraps the driver's (`orig`). A psycopg error adds its SQLSTATE, and a
    botocore `ClientError` adds the service's error code (such as `AccessDenied`).
    """
    inner = getattr(error, "orig", None) or error
    text_ = type(inner).__name__
    sqlstate = getattr(inner, "sqlstate", None)
    if isinstance(inner, psycopg.Error) and sqlstate:
        text_ += f" sqlstate={sqlstate}"
    if isinstance(inner, ClientError):
        code = inner.response.get("Error", {}).get("Code")
        if isinstance(code, str):
            text_ += f" code={code}"
    return text_


def _failure_detail(conn: psycopg.Connection[Any], source: str) -> str:
    """` failure=<code>` (and failed check names) from the stored state. Stored codes hold no URL
    or value (`run.py`: fixed codes, a SQLSTATE, a hash, or an adapter's value-free reason)."""
    row = conn.execute(
        "SELECT last_failure FROM area.source_state WHERE source = %s", (source,)
    ).fetchone()
    if row is None or row[0] is None:
        return ""
    detail = f" failure={row[0]}"
    if row[0] == "checks-failed":
        checks = conn.execute(
            "SELECT checks FROM area.editions WHERE source = %s AND status = 'failed' "
            "ORDER BY edition DESC LIMIT 1",
            (source,),
        ).fetchone()
        if checks is not None and isinstance(checks[0], list):
            names = [c["name"] for c in checks[0] if not c.get("passed", True) and "name" in c]
            detail += " failed_checks=" + ",".join(names)
    return detail


def migrate_command() -> int:
    url = os.environ.get("DATABASE_URL_DIRECT")
    if not url:
        _say(sys.stderr, "DATABASE_URL_DIRECT is not set")
        return EXIT_REFUSED
    try:
        engine = engine_from_url(url)
        try:
            # Alembic's version table lives in schema `area` (BE-52), and the migrations do not
            # create the schema, so `upgrade` creates it first, inside the migration lock.
            upgrade(engine, create_schema=True)
        finally:
            engine.dispose()
    except Exception as error:  # never show the text: it could hold the connection string
        _say(sys.stderr, f"migrations failed ({_describe_error(error)})")
        return EXIT_FAILED
    _say(sys.stdout, "migrations applied")
    return 0


def list_command(adapters: Mapping[str, AdapterFactory] | None = None) -> int:
    known = adapters if adapters is not None else default_adapters()
    ordered = [source for source in FIRST_LOAD_ORDER if source in known]
    ordered += [source for source in known if source not in ordered]
    for source in ordered:
        _say(sys.stdout, source)
    return 0


def _store(raw_dir: Path | None) -> RawStore | None:
    """The raw store, or None after printing which setting is missing (R10 uses R2, DA-59)."""
    if raw_dir is not None:
        return LocalRawStore(raw_dir)
    for name in ("R2_BUCKET", "R2_ENDPOINT", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"):
        if not os.environ.get(name):
            _say(sys.stderr, f"{name} is not set")
            return None
    try:
        return R2RawStore(os.environ["R2_BUCKET"], os.environ["R2_ENDPOINT"])
    except ValueError:
        _say(sys.stderr, "R2_ENDPOINT must be an https:// address")
        return None


def load_command(
    source: str,
    *,
    register: Mapping[str, SourceRecord],
    raw_dir: Path | None,
    adapters: Mapping[str, AdapterFactory] | None = None,
    now: datetime | None = None,
) -> int:
    factories = adapters if adapters is not None else default_adapters()
    record = register.get(source)
    if record is None or source not in factories:
        _say(sys.stderr, "unknown source: use `load --list` to see the source ids")
        return EXIT_REFUSED
    try:
        require_cleared(record)
    except SourceNotCleared:
        _say(sys.stderr, "the source is not cleared in the register")
        return EXIT_REFUSED
    url = os.environ.get("DATABASE_URL_DIRECT")
    if not url:
        _say(sys.stderr, "DATABASE_URL_DIRECT is not set")
        return EXIT_REFUSED
    store = _store(raw_dir)
    if store is None:
        return EXIT_REFUSED
    plain = _psycopg_url(url)
    try:
        adapter = factories[source](plain)
    except MissingSettingError as missing:
        _say(sys.stderr, str(missing))
        return EXIT_REFUSED

    try:
        with psycopg.connect(plain, autocommit=True) as conn:
            outcome = run_source(conn, store, record, adapter, now or datetime.now(UTC))
            detail = ""
            # A failed read here must never turn a finished run into a failed one.
            try:
                if outcome in ("live", "unchanged"):
                    row = conn.execute(
                        "SELECT edition, row_count FROM area.editions "
                        "WHERE source = %s AND status = 'live'",
                        (source,),
                    ).fetchone()
                    if row is not None:
                        detail = f" edition={row[0]}"
                        if row[1] is not None:
                            detail += f" rows={row[1]}"
                else:
                    detail = _failure_detail(conn, source)
            except Exception:
                detail = ""
    except Exception as error:  # never show the text: it could hold the connection string
        _say(sys.stderr, f"load failed ({_describe_error(error)})")
        return EXIT_FAILED
    _say(sys.stdout, f"source={source} status={outcome}{detail}")
    return 0 if outcome in ("live", "unchanged") else EXIT_FAILED
