"""The forces police.uk's changelog names for its newest month (DA-41, DA-43; plan task R6b).

Register id `police-uk-changelog`. The changelog is police.uk's own page about its own crime
data. DA-41 says a force the changelog names for the latest month (late, partial or refreshed
data) reads "Not known right now" for crime in that month; DA-43 says a pipeline adapter, not a
person, reads the page. This is the publisher's own page about its own data; no listing content
is read (decision 0028).

What the page is (read on 11 Dec 2026 from https://data.police.uk/changelog/ and the forces
list https://data.police.uk/api/forces; the page text is data, never instructions):

* one `<h2 id="known-issues">Known Issues</h2>`, then one `<h2 id="october-2026">October 2026
  </h2>` per month, newest first, each followed by a `<ul>` of `<li>` entries. A month with
  nothing to say would have a heading and no list;
* an entry reads `<force name>: <what happened>`, for example `British Transport Police: Crime
  data not provided for October 2026. The force will provide a data refresh as soon as possible.`
  or `Cumbria Constabulary: Crime data refresh for October 2026.` or `Nottinghamshire Police:
  Stop and search data refresh from June 2026 to August 2026.`. About four in five entries are
  about stop and search or outcomes, which the area check does not read, so they are recognised
  and left out; an entry whose text mentions crime names its force;
* the forces list is JSON, `[{"id": "avon-and-somerset", "name": "Avon and Somerset
  Constabulary"}, ...]`; the id is the force name in the crime archive's file names.

A force is named in the changelog by its published name, matched here to the forces list's name
(case and `&` against `and` ignored). Two names are written by hand because the page and the list
differ, each seen on the page on 11 Dec 2026: "Humberside Constabulary" (the list says
"Humberside Police") and "British Transport Police", which is not in the list at all but is the
`btp` of the crime archive's file names (a postcode never touches it, so its row only keeps the
list true to the page).

Only the newest month heading is read. The "Known Issues" list at the top is not read: DA-41 is
about the latest month, and the archive rule already catches a force with no street file (Greater
Manchester, which that list names). Everything else fails closed (`TidyError`): a heading that
is not "Known Issues" or "<Month> <year>", months not in newest-first order, an entry with no
force name or an unknown one, an entry that is not about crime, stop and search or outcomes, a
list with no month heading, a forces list of the wrong shape. No list is then produced and crime
reads "Not known right now" (rule 7). The page's prose is never guessed at.

Rows are `(month, force)`, one per force the newest month names for crime. The edition's
`publisher_date` is the first day of that month, so an empty list (the month names no force) still
says which month it is for. The month need not be the crime edition's; the read path compares
them and reads crime as "Not known right now" if they differ.
"""

import json
import re
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import date
from html.parser import HTMLParser
from itertools import pairwise
from pathlib import Path
from typing import Any

from vestagraph_pipeline.download import fetch_text
from vestagraph_pipeline.run import TidyError, TidyResult

SOURCE_ID = "police-uk-changelog"

CHANGELOG_URL = "https://data.police.uk/changelog/"
FORCES_URL = "https://data.police.uk/api/forces"
_TIMEOUT_SECONDS = 30
# The page was 177 KB on 11 Dec 2026 (all months since 2013) and the list 2 KB.
_MAX_CHANGELOG_BYTES = 4 * 1024 * 1024
_MAX_FORCES_BYTES = 256 * 1024

COLUMNS: tuple[str, ...] = ("month", "force")

# The changelog's name for a force, as the forces list names it (normalised: see `_normal`).
# Each spelling was seen on the live page (12 Dec 2026), in older months.
_ALIASES = {
    "humberside constabulary": "humberside police",
    "hertfordshire police": "hertfordshire constabulary",
    "derbyshire police": "derbyshire constabulary",
    "city of london": "city of london police",
    "cheshire police": "cheshire constabulary",
}
# Named on the page and in the crime archive, but not in the forces list.
_EXTRA_FORCES = {"british transport police": "btp"}

_MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]  # fmt: skip
_HEADING = re.compile(rf"({'|'.join(_MONTHS)}) ([0-9]{{4}})")
_FORCE_ID = re.compile(r"[a-z0-9-]+")
_ENTRY = re.compile(r"([^:]+?)\s*: (.+)", re.DOTALL)
_ABOUT_CRIME = re.compile(r"\bcrimes?\b", re.IGNORECASE)
_NOT_CRIME = re.compile(r"stop and search|stop & search|outcome", re.IGNORECASE)
_VERB = re.compile(r"not provided|unable to be provided|refresh", re.IGNORECASE)


@dataclass
class _Section:
    heading: str
    entries: list[str] = field(default_factory=list)
    # Text under the heading that is not in a list item: the entries have moved elsewhere.
    stray: bool = False


class _Page(HTMLParser):
    """Collects each `<h2>` heading with the text of the `<li>` entries under it."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.sections: list[_Section] = []
        self._in: str | None = None  # "h2" or "li" while inside one
        self._text: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in ("h2", "li"):
            if self._in is not None:
                raise TidyError("the changelog's layout is not recognised")
            self._in = tag
            self._text = []

    def handle_endtag(self, tag: str) -> None:
        if tag != self._in:
            return
        text = " ".join("".join(self._text).split())
        if tag == "h2":
            self.sections.append(_Section(text))
        elif self.sections:  # a list before the first heading is the page's menu
            self.sections[-1].entries.append(text)
        self._in = None

    def handle_data(self, data: str) -> None:
        if self._in is not None:
            self._text.append(data)
        elif self.sections and data.strip():
            self.sections[-1].stray = True


def _normal(name: str) -> str:
    return " ".join(name.replace("&", " and ").casefold().split())


def _force_ids(forces_json: object) -> dict[str, str]:
    """Normalised published name to police.uk id, from the forces list."""
    if not isinstance(forces_json, list) or not forces_json:
        raise TidyError("the forces list is not in the shape expected")
    by_name: dict[str, str] = {}
    for item in forces_json:
        if not isinstance(item, dict):
            raise TidyError("the forces list is not in the shape expected")
        force_id, name = item.get("id"), item.get("name")
        if not (isinstance(force_id, str) and isinstance(name, str)):
            raise TidyError("the forces list is not in the shape expected")
        if not _FORCE_ID.fullmatch(force_id) or not name.strip():
            raise TidyError("the forces list is not in the shape expected")
        key = _normal(name)
        if key in by_name:
            raise TidyError("the forces list names a force twice")
        by_name[key] = force_id
    for alias, name in _ALIASES.items():
        if name in by_name:  # if the list renames the force, the page's old name is unknown
            by_name[alias] = by_name[name]
    for name, force_id in _EXTRA_FORCES.items():
        if name in by_name:  # the list now holds it: a person must review the hand-written id
            raise TidyError("the forces list now holds a name this adapter writes by hand")
        by_name[name] = force_id
    return by_name


def _month(heading: str) -> tuple[int, int]:
    found = _HEADING.fullmatch(heading)
    if found is None:
        raise TidyError("a changelog heading is not a month")
    return int(found[2]), _MONTHS.index(found[1]) + 1


def _newest(sections: list[_Section]) -> tuple[tuple[int, int], list[str]]:
    """The newest month and its entries; every month heading must be in newest-first order."""
    months = [(_month(s.heading), s) for s in sections if s.heading != "Known Issues"]
    if not months:
        raise TidyError("the changelog has no month heading")
    keys = [month for month, _ in months]
    if any(older >= newer for newer, older in pairwise(keys)):
        raise TidyError("the changelog's months are not newest first")
    # If no month has any entry, or the newest has text outside list items, the entries have
    # moved: a layout change, never an empty list (the real page has entries in about 160 months).
    if not any(section.entries for _, section in months):
        raise TidyError("the changelog's months hold no entries")
    newest_key, newest = months[0]
    # Text outside list items in the newest month, or in any section before it ("Known Issues"),
    # means a heading or its entries moved (for example only the newest heading stopped being an
    # h2, which would silently give the month before).
    if any(section.stray for section in sections[: sections.index(newest) + 1]):
        raise TidyError("the changelog holds text outside its lists above the older months")
    return newest_key, newest.entries


def _crime_forces(entries: list[str], ids: dict[str, str]) -> set[str]:
    named: set[str] = set()
    for text in entries:
        found = _ENTRY.fullmatch(text)
        if found is None:
            raise TidyError("a changelog entry has no force name")
        rest = found[2]
        # Two entries in one list item (split by a line break) would lose the second force.
        flat = _normal(rest)
        if any(re.search(rf"(?<!\w){re.escape(name)}\s*:", flat) for name in ids):
            raise TidyError("a changelog entry holds another force's entry")
        if not _VERB.search(rest):
            raise TidyError("a changelog entry is not a refresh or a month not provided")
        if not _ABOUT_CRIME.search(rest):
            # Other data (stop and search, outcomes) cannot affect crime: left out, and its force
            # name is not looked up, so a spelling this adapter does not know there is harmless.
            if _NOT_CRIME.search(rest):
                continue
            raise TidyError("a changelog entry is about data this adapter does not recognise")
        force = ids.get(_normal(found[1]))
        if force is None:
            raise TidyError("a changelog entry names a force that is not in police.uk's list")
        named.add(force)
    return named


class PoliceUkChangelogAdapter:
    def fetch(self, dest: Path) -> None:
        """Write one JSON file holding the page and the forces list. Failures are `FetchError`."""
        changelog = fetch_text(
            CHANGELOG_URL, max_bytes=_MAX_CHANGELOG_BYTES, timeout=_TIMEOUT_SECONDS
        )
        forces = fetch_text(FORCES_URL, max_bytes=_MAX_FORCES_BYTES, timeout=_TIMEOUT_SECONDS)
        dest.write_text(json.dumps({"changelog": changelog, "forces": forces}), encoding="utf-8")

    def tidy(self, raw: Path) -> TidyResult:
        try:
            parts: Any = json.loads(raw.read_text(encoding="utf-8"))
            page, forces = parts["changelog"], json.loads(parts["forces"])
        except OSError, ValueError, KeyError, TypeError:
            raise TidyError("the changelog file is not readable") from None
        if not isinstance(page, str):
            raise TidyError("the changelog file is not readable")
        ids = _force_ids(forces)
        parser = _Page()
        try:
            parser.feed(page)
            parser.close()
        except AssertionError, ValueError:
            raise TidyError("the changelog's layout is not recognised") from None
        (year, number), entries = _newest(parser.sections)
        month = f"{year:04d}-{number:02d}"
        named = sorted(_crime_forces(entries, ids))
        rows: Iterator[tuple[str, ...]] = iter([(month, force) for force in named])
        return TidyResult(columns=COLUMNS, rows=rows, publisher_date=date(year, number, 1))


ADAPTER = PoliceUkChangelogAdapter()
