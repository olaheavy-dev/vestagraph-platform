"""DfE Get Information about Schools (GIAS), the daily "all establishment data" file.

Register id `dfe-schools` (batch 6, ticket 6B, issues #129 and #349 for the school URN). Licence:
Open Government Licence; credit the source (the register record, 6R, holds the attribution line).

What the publisher's file is (read on 14 Dec 2026 from the file dated 13 Dec 2026, by a plain
GET; a copy was kept only in a scratch folder, and no content is stored here):

* `https://ea-edubase-api-prod.azurewebsites.net/edubase/downloads/public/edubasealldata<YYYYMMDD>.csv`,
  one CSV of every establishment GIAS holds, about 65 MB, 52,656 rows and 135 columns on
  13 Dec 2026. The file is **Windows-1252** text (cp1252), not UTF-8: it is decoded explicitly
  and a byte cp1252 cannot decode fails the tidy. Every cell is quoted.
* Keys: `URN` (the unique reference number, all digits, kept as text and as the table's unique
  key; #349 uses it as the source identifier for Report a problem), `Easting` and `Northing`
  (British National Grid whole metres; empty for 1,785 rows, and `0` for 137 more), `OpenDate`
  as `dd-mm-yyyy` (empty for about 30,000 rows).
* `GOR (code)` is the region: `A B D E F G H J K` are the nine English regions, `W` is Wales
  ("Wales (pseudo)") and `Z` is "Not Applicable" (offshore and overseas). The adapter derives
  `nation` from it: `england`, `wales` (the area contract's spelling), or `None` when GIAS
  gives no region (rule 6: a non-English row is kept with its nation, never dropped silently,
  so the reader applies England first).

How it is fetched (policy): the project's recorded reading of GIAS's acceptable use policy
(docs/references/data-sources.md, checked 11 Nov 2026) is: "OGL; credit the source. Bulk data
comes from the daily public downloads; automated crawling and scraping of the site is
forbidden. API users must authenticate and respect quotas." So this adapter fetches only the
published daily file, by a plain HTTPS GET, never the service's web pages or its API. On 14 Dec
2026 the policy page itself (get-information-schools.service.gov.uk/AcceptableUsePolicy) and
the downloads page returned HTTP 403 to this project's agent sandbox (WebFetch, curl and a web
archive copy), so the wording above is the 11 Nov 2026 reading and was not re-read. The file
is published once a day and the day's file may not exist yet, so `fetch` tries today's date,
then each earlier day, for `FETCH_DAYS` (3) days in all. A 404 moves on to the next day; any
other failure, a body that is not the CSV (no `"URN"` header) or no file in 3 days is a
`FetchError`. The server answered HEAD with 500 on 14 Dec 2026, so only GET is used.
The file's date is in its name only, not in its content, so `publisher_date` is `None` and
freshness counts from the fetch (as for the deprivation adapter).

Which establishments are kept (founder, 14 Dec 2026: all schools, independent and special
included, open ones only, each with its type and phase; no further education colleges,
universities or children's centres; ruling for the codes from the controller the same day).
The codes are GIAS's `TypeOfEstablishment (code)` list, as published in the file's own
code and name columns (read 13 Dec 2026), grouped by `EstablishmentTypeGroup`:

* kept: group 3 independent (06 City technology college, 11 Other independent school); group 4
  LA maintained (01 Community, 02 Voluntary aided, 03 Voluntary controlled, 05 Foundation, 14
  Pupil referral unit, 15 LA nursery school); group 5 special (07, 08, 10, 12); group 10
  academies except 16-19 (28, 33, 34, 42, 43, 44); group 11 free schools except 16 to 19 (35,
  36, 38, 40 University technical college, 41 Studio school); group 6 Welsh establishment (30);
* dropped: group 1 colleges (18 Further education, 31 Sixth form centre); group 2 universities
  (29); 16-19 academies and free schools (45, 46, 57, 39); and group 9 and 13: special post-16
  (32), secure units (24), offshore (25), service children's education (26), miscellaneous
  (27), British schools overseas (37), institution funded by another government department
  (56), online providers (49).
* A type code in neither list fails the tidy, naming the code, so a new type is never silently
  included or excluded: someone decides it. There are no children's centres in the file.
* `EstablishmentStatus (code)`: 1 Open and 3 "Open, but proposed to close" are kept; 2 Closed and
  4 "Proposed to open" are dropped. Any other status code fails the tidy.

Kept per school: URN, name, type (code, name, group code and name), status, phase (code and
name), the point (`easting`, `northing`, text of whole metres), the local authority (code and
name), region and derived nation, and the opening date (ISO). A school with no coordinates, or
`0`, or only one of the two, has `None` for both, never 0,0 (rule 7).

Privacy (decision-level): the file holds person-named columns: `HeadTitle (name)`,
`HeadFirstName`, `HeadLastName` and `HeadPreferredJobTitle`; it also holds a telephone number
and a school website. The adapter reads only the columns listed in `HEADERS` (an allow-list), so
none of those is read, stored or logged. A test proves no person-named column reaches the table.

The stored raw copy is the publisher's file reduced to the allow-listed columns, in the
publisher's header order and encoding, because the full file names people and decision 0061 says
Cloudflare R2 and GitHub Actions handle no personal data: `fetch` streams the download into that
reduced copy, deletes the download and leaves only the copy at `dest`, so the run stores the
reduced file, never the original. A missing allow-listed column fails `fetch` (naming the column,
never a value), and so does any decode or CSV error, with no file left behind.

Assumptions a contract test must watch: the file's name pattern and host; the cp1252 encoding;
the 135-column header spelling (a renamed kept column fails the tidy); `GOR` codes (a new
letter reads as no nation); the `dd-mm-yyyy` date; the type code list above.

Tidy keeps each fact as published (rule 2): it never counts or fills in a value.
"""

import csv
import re
import tempfile
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from vestagraph_pipeline.download import FetchNotFound, download_https
from vestagraph_pipeline.run import FetchError, TidyError, TidyResult

SOURCE_ID = "dfe-schools"

_HOST = "https://ea-edubase-api-prod.azurewebsites.net"
DOWNLOAD_URL = f"{_HOST}/edubase/downloads/public/edubasealldata<YYYYMMDD>.csv"
_URL_TEMPLATE = f"{_HOST}/edubase/downloads/public/edubasealldata{{day}}.csv"
FETCH_DAYS = 3
_TIMEOUT_SECONDS = 180
# The file was 65 MB on 13 Dec 2026.
_MAX_DOWNLOAD_BYTES = 400 * 1024 * 1024
_ENCODING = "cp1252"

# GIAS `TypeOfEstablishment (code)`: kept and dropped, with the name GIAS publishes for each.
KEPT_TYPE_CODES: dict[str, str] = {
    "06": "City technology college",
    "11": "Other independent school",
    "01": "Community school",
    "02": "Voluntary aided school",
    "03": "Voluntary controlled school",
    "05": "Foundation school",
    "14": "Pupil referral unit",
    "15": "Local authority nursery school",
    "07": "Community special school",
    "08": "Non-maintained special school",
    "10": "Other independent special school",
    "12": "Foundation special school",
    "28": "Academy sponsor led",
    "33": "Academy special sponsor led",
    "34": "Academy converter",
    "42": "Academy alternative provision converter",
    "43": "Academy alternative provision sponsor led",
    "44": "Academy special converter",
    "35": "Free schools",
    "36": "Free schools special",
    "38": "Free schools alternative provision",
    "40": "University technical college",
    "41": "Studio schools",
    "30": "Welsh establishment",
}
DROPPED_TYPE_CODES: dict[str, str] = {
    "18": "Further education",
    "31": "Sixth form centres",
    "29": "Higher education institutions",
    "45": "Academy 16-19 converter",
    "46": "Academy 16 to 19 sponsor led",
    "57": "Academy secure 16 to 19",
    "39": "Free schools 16 to 19",
    "32": "Special post 16 institution",
    "24": "Secure units",
    "25": "Offshore schools",
    "26": "Service children's education",
    "27": "Miscellaneous",
    "37": "British schools overseas",
    "56": "Institution funded by other government department",
    "49": "Online provider",
}
# `EstablishmentStatus (code)`: 1 Open, 3 Open but proposed to close; 2 Closed, 4 Proposed to open.
_KEPT_STATUS = frozenset({"1", "3"})
_DROPPED_STATUS = frozenset({"2", "4"})

_ENGLISH_REGIONS = frozenset("ABDEFGHJK")

# (header in the publisher's file, our column name): the allow-list. Nothing else is read.
HEADERS: tuple[tuple[str, str], ...] = (
    ("URN", "urn"),
    ("EstablishmentName", "name"),
    ("TypeOfEstablishment (code)", "type_code"),
    ("TypeOfEstablishment (name)", "type_name"),
    ("EstablishmentTypeGroup (code)", "type_group_code"),
    ("EstablishmentTypeGroup (name)", "type_group_name"),
    ("EstablishmentStatus (code)", "status_code"),
    ("EstablishmentStatus (name)", "status_name"),
    ("PhaseOfEducation (code)", "phase_code"),
    ("PhaseOfEducation (name)", "phase_name"),
    ("Easting", "easting"),
    ("Northing", "northing"),
    ("LA (code)", "la_code"),
    ("LA (name)", "la_name"),
    ("GOR (code)", "region_code"),
    ("GOR (name)", "region_name"),
    ("OpenDate", "open_date"),
)
# The publisher's headers that `fetch` keeps in the stored raw copy and `tidy` reads: one list for
# both, so the raw store and the table hold the same allow-list and nothing else.
ALLOW_LIST: tuple[str, ...] = tuple(theirs for theirs, _ in HEADERS)
COLUMNS: tuple[str, ...] = (
    "urn",
    "name",
    "type_code",
    "type_name",
    "type_group_code",
    "type_group_name",
    "status_code",
    "status_name",
    "phase_code",
    "phase_name",
    "easting",
    "northing",
    "la_code",
    "la_name",
    "region_code",
    "region_name",
    "nation",
    "open_date",
)
# The point is whole metres of the British National Grid; the date is an ISO date.
COLUMN_TYPES = {"easting": "integer", "northing": "integer", "open_date": "date"}
INDEX_COLUMNS: tuple[str, ...] = ("easting",)
UNIQUE_COLUMNS: tuple[str, ...] = ("urn",)

_DIGITS = re.compile(r"[0-9]+")
_DATE = re.compile(r"([0-9]{2})-([0-9]{2})-([0-9]{4})")


def _today() -> date:
    return datetime.now(UTC).date()


def _nation(region: str) -> str | None:
    if region in _ENGLISH_REGIONS:
        return "england"
    if region == "W":
        return "wales"
    return None


class DfeSchoolsAdapter:
    def fetch(self, dest: Path) -> None:
        """Download the newest daily file (last `FETCH_DAYS` days), keep only the allow-listed
        columns in `dest` and delete the download. Failure is a `FetchError`, with no file left."""
        today = _today()
        with tempfile.TemporaryDirectory(prefix="vestagraph-gias-") as directory:
            download = Path(directory) / "download"
            try:
                for back in range(FETCH_DAYS):
                    day = (today - timedelta(days=back)).strftime("%Y%m%d")
                    try:
                        download_https(
                            _URL_TEMPLATE.format(day=day),
                            download,
                            max_bytes=_MAX_DOWNLOAD_BYTES,
                            timeout=_TIMEOUT_SECONDS,
                        )
                    except FetchNotFound:
                        continue
                    self._check_is_the_csv(download)
                    self._reduce(download, dest)
                    return
                raise FetchError("no daily file was found")
            except BaseException:
                dest.unlink(missing_ok=True)
                raise
            finally:
                # The full file names people: it never outlives this call.
                download.unlink(missing_ok=True)

    @staticmethod
    def _reduce(download: Path, dest: Path) -> None:
        """Write `dest`: the allow-listed columns only, in the publisher's order and encoding."""
        try:
            with (
                download.open(encoding=_ENCODING, newline="") as source_text,
                dest.open("w", encoding=_ENCODING, newline="") as out,
            ):
                reader = csv.reader(source_text)
                header = next(reader, None)
                if header is None:
                    raise FetchError("the download is empty")
                names = [name.strip() for name in header]
                missing = [name for name in ALLOW_LIST if name not in names]
                if missing:
                    raise FetchError("column missing from the download: " + ", ".join(missing))
                if len(set(names)) != len(names):
                    raise FetchError("the download header repeats a column name")
                keep = [index for index, name in enumerate(names) if name in ALLOW_LIST]
                writer = csv.writer(out, quoting=csv.QUOTE_ALL, lineterminator="\r\n")
                writer.writerow([names[index] for index in keep])
                width = max(keep)
                for line in reader:
                    if len(line) <= width:
                        # A short row cannot be reduced safely; the cells are not named.
                        raise FetchError("a row of the download has too few cells")
                    writer.writerow([line[index] for index in keep])
        except OSError, UnicodeDecodeError, csv.Error:
            raise FetchError("the download could not be read") from None

    @staticmethod
    def _check_is_the_csv(dest: Path) -> None:
        try:
            with dest.open("rb") as handle:
                start = handle.read(16)
        except OSError:
            raise FetchError("the download could not be read") from None
        if not start.startswith(b'"URN",'):
            raise FetchError("the download is not the establishment CSV")

    def tidy(self, raw: Path) -> TidyResult:
        """Check the header now (a renamed column fails here); stream the rows later."""
        positions = self._positions(raw)
        return TidyResult(
            columns=COLUMNS,
            rows=self._rows(raw, positions),
            publisher_date=None,
            column_types=COLUMN_TYPES,
            unique_columns=UNIQUE_COLUMNS,
            index_columns=INDEX_COLUMNS,
        )

    # -- internals ---------------------------------------------------------------------------

    @staticmethod
    def _positions(raw: Path) -> dict[str, int]:
        try:
            with raw.open(encoding=_ENCODING, newline="") as text:
                header = next(csv.reader(text), None)
        except UnicodeDecodeError, csv.Error, OSError:
            raise TidyError("the file could not be read") from None
        if header is None:
            raise TidyError("the file is empty")
        names = [name.strip() for name in header]
        if len(set(names)) != len(names):
            raise TidyError("the header repeats a column name")
        missing = [theirs for theirs, _ in HEADERS if theirs not in names]
        if missing:
            raise TidyError("column missing from the file: " + ", ".join(missing))
        return {ours: names.index(theirs) for theirs, ours in HEADERS}

    def _rows(self, raw: Path, positions: dict[str, int]) -> Iterator[tuple[str | None, ...]]:
        width = max(positions.values())
        kept = 0
        try:
            with raw.open(encoding=_ENCODING, newline="") as text:
                reader = csv.reader(text)
                next(reader)
                for number, line in enumerate(reader, start=2):
                    if len(line) <= width:
                        raise TidyError(f"line {number} has too few cells")
                    row = self._row(line, positions, number)
                    if row is not None:
                        kept += 1
                        yield row
        except OSError, UnicodeDecodeError, csv.Error:
            raise TidyError("the file could not be read") from None
        if kept == 0:
            raise TidyError("the file has no open school in it")

    @staticmethod
    def _row(
        line: list[str], positions: dict[str, int], number: int
    ) -> tuple[str | None, ...] | None:
        cell = {ours: line[position].strip() for ours, position in positions.items()}
        code = cell["type_code"]
        if code not in KEPT_TYPE_CODES and code not in DROPPED_TYPE_CODES:
            # The code is a published code, not a person's value, so it is named.
            raise TidyError(f"line {number}: unknown establishment type code {code!r}")
        status = cell["status_code"]
        if status not in _KEPT_STATUS and status not in _DROPPED_STATUS:
            raise TidyError(f"line {number}: unknown establishment status code {status!r}")
        if code in DROPPED_TYPE_CODES or status in _DROPPED_STATUS:
            return None
        if not _DIGITS.fullmatch(cell["urn"]):
            raise TidyError(f"line {number}, column urn: not a number")
        easting, northing = DfeSchoolsAdapter._point(cell, number)
        out: dict[str, str | None] = {
            ours: (value or None) for ours, value in cell.items() if ours in COLUMNS
        }
        out["easting"], out["northing"] = easting, northing
        out["nation"] = _nation(cell["region_code"])
        out["open_date"] = DfeSchoolsAdapter._open_date(cell["open_date"], number)
        return tuple(out.get(name) for name in COLUMNS)

    @staticmethod
    def _point(cell: dict[str, str], number: int) -> tuple[str | None, str | None]:
        values: list[str] = []
        for ours in ("easting", "northing"):
            value = cell[ours]
            if value and not _DIGITS.fullmatch(value):
                raise TidyError(f"line {number}, column {ours}: not a whole number")
            values.append(value)
        # An empty or zero coordinate is no place (rule 7); one without the other is no point.
        if any(value == "" or int(value) == 0 for value in values):
            return None, None
        return values[0], values[1]

    @staticmethod
    def _open_date(text: str, number: int) -> str | None:
        if text == "":
            return None
        found = _DATE.fullmatch(text)
        if found is None:
            raise TidyError(f"line {number}, column open_date: not a date")
        try:
            return date(int(found[3]), int(found[2]), int(found[1])).isoformat()
        except ValueError:
            raise TidyError(f"line {number}, column open_date: not a date") from None


ADAPTER = DfeSchoolsAdapter()
