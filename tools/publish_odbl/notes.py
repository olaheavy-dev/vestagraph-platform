"""The text of the ODbL release notes (batch 7, task 7O).

Pure text: no network, no file access. The names come from the Open Database Licence 1.0 page
(https://opendatacommons.org/licenses/odbl/1-0/) and OpenStreetMap's copyright page
(https://www.openstreetmap.org/copyright). The notice sentence is the one the Open Data Commons ODbL
summary page (https://opendatacommons.org/licenses/odbl/) suggests for a database, word for word.
It makes no other statement about what the licence requires of a reader.

Runs on the workflow runner's Python 3.12 with the standard library only, so it does not import
`osm_places` (which needs pyosmium): `Manifest` below lists only the keys it reads.
"""

from typing import TypedDict

ODBL_URL = "https://opendatacommons.org/licenses/odbl/1-0/"
OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright"
# The https form of the DbCL 1.0 link that the ODbL summary page gives.
DBCL_URL = "https://opendatacommons.org/licenses/dbcl/1-0/"
CREDIT = "© OpenStreetMap contributors"


class Manifest(TypedDict):
    """The keys of `manifest.json` that the notes read (written by `osm_places.extract`)."""

    osm_date: str
    extract_name: str
    extract_md5: str
    rows_by_subtype: dict[str, int]


def release_notes(manifest: Manifest) -> str:
    """Return the Markdown notes for release `odbl-<osm_date>`."""
    rows = manifest["rows_by_subtype"]
    counts = "\n".join(f"- {subtype}: {rows[subtype]}" for subtype in sorted(rows))
    return f"""{CREDIT}

This database is made available under the Open Database License: {ODBL_URL}. Any rights in \
individual contents of the database are licensed under the Database Contents License: {DBCL_URL}

Copyright and licence details: {OSM_COPYRIGHT_URL}

## What this is

`osm-places.csv.gz` is the table of places that Vestagraph shows, taken from OpenStreetMap. We \
extracted it from the Geofabrik England extract of {manifest["osm_date"]} (file \
`{manifest["extract_name"]}`, MD5 `{manifest["extract_md5"]}`). `manifest.json` lists the checks \
and counts for this file, including its SHA-256.

## Rows by type

{counts}

## What is not in it

- Childcare is not included.
- Places of worship have a name and a position only. They carry no religion or denomination.
"""
