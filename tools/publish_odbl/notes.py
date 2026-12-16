"""The text of the ODbL release notes (batch 7, task 7O).

Pure text: no network, no file access. The names come from the Open Database Licence 1.0 page
(https://opendatacommons.org/licenses/odbl/1-0/) and OpenStreetMap's copyright page
(https://www.openstreetmap.org/copyright), which asks for the credit "© OpenStreetMap contributors"
and says the data is available under the Open Database Licence.

Runs on the workflow runner's Python 3.12 with the standard library only, so it does not import
`osm_places` (which needs pyosmium): `Manifest` below lists only the keys it reads.
"""

from typing import TypedDict

ODBL_URL = "https://opendatacommons.org/licenses/odbl/1-0/"
OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright"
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

This data is available under the [Open Database License 1.0]({ODBL_URL}) (ODbL). Anyone who \
uses it must credit "{CREDIT}" and, if they change it or build on it, share the result under the \
same licence. See [{OSM_COPYRIGHT_URL}]({OSM_COPYRIGHT_URL}).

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
