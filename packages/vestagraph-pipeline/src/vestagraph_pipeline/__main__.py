"""The pipeline's command line: `python -m vestagraph_pipeline state-file <path>` (R10b, DA-47).

`state-file` reads `area.editions` and `area.source_state` through the pipeline's own role
(`DATABASE_URL_DIRECT`), works out each source's state as of now and writes the file the API
reads as `DATA_STATE_FILE`. The file holds source ids, states, edition numbers and dates only.
On any database error it writes nothing, prints one fixed message and exits with 1: the
error text is never shown, because it could hold the connection string.
"""

import argparse
import os
import sys
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path

import psycopg
from sqlalchemy.engine import make_url

from vestagraph_pipeline.freshness import source_states, write_state_file
from vestagraph_pipeline.register import SourceRecord, load_register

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
) -> int:
    parser = argparse.ArgumentParser(prog="vestagraph_pipeline")
    commands = parser.add_subparsers(dest="command", required=True)
    state_file = commands.add_parser("state-file", help="write the data state file")
    state_file.add_argument("path", type=Path)
    state_file.add_argument("--register", type=Path, default=_REGISTER_PATH)
    args = parser.parse_args(argv)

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
