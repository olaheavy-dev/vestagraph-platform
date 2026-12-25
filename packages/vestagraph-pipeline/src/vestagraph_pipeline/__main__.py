"""The pipeline's command line (R10b, DA-47; the runner, DA-59).

- `python -m vestagraph_pipeline migrate`: create the `area` schema if missing, then run the
  migrations to head on `DATABASE_URL_DIRECT`.
- `python -m vestagraph_pipeline load <source-id>`: fetch one source and take it live (raw file
  to R2 from `R2_BUCKET`, `R2_ENDPOINT` and the `AWS_*` keys). `load --list` prints the source
  ids in the first-load order. Exit codes: 0 live or unchanged, 1 a failed run, 2 a refused
  start (a missing setting, an unknown or not cleared source). No message holds a secret.
- `python -m vestagraph_pipeline state-file <path>`:

`state-file` reads `area.editions` and `area.source_state` through the pipeline's own role
(`DATABASE_URL_DIRECT`), works out each source's state as of now and writes the file the API
reads as `DATA_STATE_FILE`. The file holds source ids, states, edition numbers and dates only.
On any database error it writes nothing, prints one fixed message and exits with 1: the
error text is never shown, because it could hold the connection string.
"""

import argparse
import logging
import os
import sys
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path

import psycopg
from sqlalchemy.engine import make_url

from vestagraph_pipeline.freshness import source_states, write_state_file
from vestagraph_pipeline.register import SourceRecord, load_register
from vestagraph_pipeline.runner import (
    EXIT_REFUSED,
    AdapterFactory,
    list_command,
    load_command,
    migrate_command,
)

_REGISTER_PATH = (
    Path(__file__).resolve().parents[4]
    / "packages"
    / "fixtures"
    / "reference"
    / "source-register.json"
)
_FAILED = "state file not written: the database could not be read"


def main(
    argv: Sequence[str] | None = None,
    *,
    register: Mapping[str, SourceRecord] | None = None,
    now: datetime | None = None,
    adapters: Mapping[str, AdapterFactory] | None = None,
) -> int:
    parser = argparse.ArgumentParser(prog="vestagraph_pipeline")
    commands = parser.add_subparsers(dest="command", required=True)
    state_file = commands.add_parser("state-file", help="write the data state file")
    state_file.add_argument("path", type=Path)
    state_file.add_argument("--register", type=Path, default=_REGISTER_PATH)
    commands.add_parser("migrate", help="create the area schema if missing, then run migrations")
    load = commands.add_parser("load", help="fetch one source and take it live")
    load.add_argument("source", nargs="?", help="a source id from the register")
    load.add_argument("--list", action="store_true", dest="list_sources", help="print source ids")
    load.add_argument("--register", type=Path, default=_REGISTER_PATH)
    load.add_argument(
        "--raw-dir",
        type=Path,
        default=None,
        help="keep raw files in this folder (tests and a server without R2 only; R10 uses R2)",
    )
    args = parser.parse_args(argv)

    # urllib3 and botocore can log a warning that names the R2 host (a retry, a failed
    # connection). Keep their messages out of the output: only errors, never warnings.
    for name in ("urllib3", "botocore"):
        logging.getLogger(name).setLevel(logging.ERROR)

    if args.command == "migrate":
        return migrate_command()
    if args.command == "load":
        if args.list_sources:
            return list_command(adapters)
        if not args.source:
            sys.stderr.write("a source id is needed: use `load --list` to see them\n")
            return EXIT_REFUSED
        records = register if register is not None else load_register(args.register)
        return load_command(
            args.source, register=records, raw_dir=args.raw_dir, adapters=adapters, now=now
        )

    url = os.environ.get("DATABASE_URL_DIRECT")
    if not url:
        sys.stderr.write("DATABASE_URL_DIRECT is not set; state file not written\n")
        return 1
    records = register if register is not None else load_register(args.register)
    try:
        plain = make_url(url).set(drivername="postgresql").render_as_string(hide_password=False)
        with psycopg.connect(plain, autocommit=True) as connection:
            states = source_states(connection, records, now or datetime.now(UTC))
    except Exception:  # never show the error: it could hold the connection string
        sys.stderr.write(_FAILED + "\n")
        return 1
    if not states:
        sys.stderr.write("no live sources found; state file not written\n")
        return 1
    if not args.path.parent.is_dir():
        sys.stderr.write("the target folder does not exist; state file not written\n")
        return 1
    write_state_file(args.path, states)
    sys.stdout.write(f"wrote {len(states)} sources to the state file\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
