"""English Indices of Deprivation 2025, File 7 (every score, rank and decile per LSOA).

Register id `indices-of-deprivation-2025` (decisions 0061 and 0070, plan Task 4, ticket B2-8).
Licence: Open Government Licence v3.0, read on the statistical release page on 11 Dec 2026 (the
quoted line is in the register's `licenceEvidence`).

What the publisher's file is (read from the GOV.UK Content API answer for
`government/statistics/english-indices-of-deprivation-2025` and from the file's first line on
11 Dec 2026):

* the attachment titled "File 7: All ranks, scores, deciles and population denominators for the
  Indices of Deprivation", one CSV (UTF-8, comma separated, about 10 MB, 33,755 rows, England
  only, one row per 2021 LSOA);
* four identifying columns (LSOA code and name with the 2021 boundaries, council code and name
  with the 2024 boundaries), then a score, a rank and a decile for the Index of Multiple
  Deprivation, each of the seven domains, the two supplementary indices (IDACI and IDAOPI) and
  the six sub-domains, then four population denominators (mid 2022).

Column names. Our name for each column is built from the publisher's header by one rule: take
the header up to " (where " (the explanation of what rank 1 or decile 1 means), drop a trailing
"(rate)", and write the domain as a short key (the acronym in brackets for IMD, IDACI and IDAOPI,
the first word for Income, Employment, Health, Crime, the first word of the others) followed by
`_score`, `_rank` or `_decile`: "Index of Multiple Deprivation (IMD) Score" is `imd_score`;
"Crime Rank (where 1 is most deprived)" is `crime_rank`. The sub-domains keep their full short
name (`adult_skills_score`). The four identifying columns are `lsoa_code`, `lsoa_name`,
`council_code` and `council_name`; the denominators keep their publisher label and year
(`total_population_mid_2022`). The headers are pinned below exactly as published, so a renamed
column fails at the header, naming it.

Assumptions (the points a nightly contract test must keep watching):

1. The attachment is found by its title, `File 7` at the start (`^File 7\\b`, so not File 17),
   through the GOV.UK Content API, because the file's address changes with each release.
2. The publisher's own header for the Children and Young People decile is cut short in the file
   ("... 10% of LSO"); it is pinned as published.
3. The file carries no date (the publisher reissued the files as v2 on 13 and 17 Nov 2025, but
   that is on the page, not in the file), so `publisher_date` is `None` and freshness counts
   from the fetch, as for the flood adapter. `tidy` works on a stored raw file alone.
4. Ranks, deciles and the population denominators are whole numbers; scores are decimals and may
   be negative. No empty cell was seen in the file, but an empty cell is kept as `None`.

Tidy keeps each fact as published (rule 2): it never rounds, ranks or fills in a value, and an
empty cell is `None`, never zero (rule 7). Tidy returns the published text; the edition loader
stores ranks, deciles and populations as `integer` and scores as `numeric` (`COLUMN_TYPES`), and the
register's Table Schema holds the range checks.
"""

import csv
import re
from collections.abc import Iterator
from pathlib import Path

from vestagraph_pipeline.download import download_https
from vestagraph_pipeline.govuk import current_attachment
from vestagraph_pipeline.run import TidyError, TidyResult

SOURCE_ID = "indices-of-deprivation-2025"

PAGE_PATH = "government/statistics/english-indices-of-deprivation-2025"
ATTACHMENT_TITLE = re.compile(r"^File 7\b")
_TIMEOUT_SECONDS = 120
# File 7 was 9.9 MB on 11 Dec 2026: this limit leaves room to grow and stops a wrong or hostile
# response from filling the disk.
_MAX_DOWNLOAD_BYTES = 100 * 1024 * 1024

_WHERE = " (where 1 is most deprived)"
_WHERE_DECILE = " (where 1 is most deprived 10% of LSOAs)"
# Assumption 2: the publisher's own header is cut short here.
_WHERE_DECILE_CUT = " (where 1 is most deprived 10% of LSO"

_IDENTIFYING: tuple[tuple[str, str], ...] = (
    ("LSOA code (2021)", "lsoa_code"),
    ("LSOA name (2021)", "lsoa_name"),
    ("Local Authority District code (2024)", "council_code"),
    ("Local Authority District name (2024)", "council_name"),
)

# (publisher's label before " Score" / " Rank" / " Decile", our key, extra text after "Score").
_MEASURES: tuple[tuple[str, str, str], ...] = (
    ("Index of Multiple Deprivation (IMD)", "imd", ""),
    ("Income", "income", " (rate)"),
    ("Employment", "employment", " (rate)"),
    ("Education, Skills and Training", "education", ""),
    ("Health Deprivation and Disability", "health", ""),
    ("Crime", "crime", ""),
    ("Barriers to Housing and Services", "barriers", ""),
    ("Living Environment", "living_environment", ""),
    ("Income Deprivation Affecting Children Index (IDACI)", "idaci", " (rate)"),
    ("Income Deprivation Affecting Older People (IDAOPI)", "idaopi", " (rate)"),
    ("Children and Young People Sub-domain", "children_young_people", ""),
    ("Adult Skills Sub-domain", "adult_skills", ""),
    ("Geographical Barriers Sub-domain", "geographical_barriers", ""),
    ("Wider Barriers Sub-domain", "wider_barriers", ""),
    ("Indoors Sub-domain", "indoors", ""),
    ("Outdoors Sub-domain", "outdoors", ""),
)

_DENOMINATORS: tuple[tuple[str, str], ...] = (
    ("Total population: mid 2022", "total_population_mid_2022"),
    ("Dependent Children aged 0-15: mid 2022", "dependent_children_0_15_mid_2022"),
    ("Older population aged 60 and over: mid 2022", "older_population_60_plus_mid_2022"),
    (
        "Working age population 18-66 (for use with Employment Deprivation Domain): mid 2022",
        "working_age_population_18_66_mid_2022",
    ),
)


def _measure_columns() -> Iterator[tuple[str, str]]:
    for label, key, rate in _MEASURES:
        decile_where = _WHERE_DECILE_CUT if key == "children_young_people" else _WHERE_DECILE
        yield f"{label} Score{rate}", f"{key}_score"
        yield f"{label} Rank{_WHERE}", f"{key}_rank"
        yield f"{label} Decile{decile_where}", f"{key}_decile"


# (header in the publisher's file, our column name), in the publisher's column order.
COLUMNS: tuple[tuple[str, str], ...] = (
    *_IDENTIFYING,
    *_measure_columns(),
    *_DENOMINATORS,
)
_TEXT_COLUMNS = frozenset(ours for _, ours in _IDENTIFYING)

# Column types (decision BE-54). Scores are published decimals (they can be negative), so
# `numeric` (exact). Ranks, deciles and the mid-2022 population counts are whole numbers (ranks
# reach about 33,000 and populations a few thousand per LSOA), so `integer`. Codes and names stay
# text.
COLUMN_TYPES = {
    ours: "numeric" if ours.endswith("_score") else "integer"
    for _, ours in COLUMNS
    if ours not in _TEXT_COLUMNS
}

# Indexes made with every edition (R6 review I2): the read path looks a neighbourhood up by its code
# and reads the highest rank.
INDEX_COLUMNS: tuple[str, ...] = ("lsoa_code", "imd_rank")

_WHOLE_NUMBER = re.compile(r"[0-9]+")
_DECIMAL = re.compile(r"-?[0-9]+(?:\.[0-9]+)?")


def _is_decimal_column(name: str) -> bool:
    return name.endswith("_score")


class IodAdapter:
    def fetch(self, dest: Path) -> None:
        """Find File 7 on the publication page and download it. Any failure is a `FetchError`."""
        attachment = current_attachment(PAGE_PATH, title_pattern=ATTACHMENT_TITLE)
        download_https(
            attachment.url, dest, max_bytes=_MAX_DOWNLOAD_BYTES, timeout=_TIMEOUT_SECONDS
        )

    def tidy(self, raw: Path) -> TidyResult:
        """Check the header now (so a renamed column fails here) and stream the rows later."""
        positions = self._positions(raw)
        columns = tuple(ours for _, ours in COLUMNS)
        return TidyResult(
            columns=columns,
            rows=self._rows(raw, positions),
            publisher_date=None,
            column_types=COLUMN_TYPES,
            index_columns=INDEX_COLUMNS,
        )

    # -- internals ---------------------------------------------------------------------------

    @staticmethod
    def _positions(raw: Path) -> list[int]:
        try:
            with raw.open(encoding="utf-8-sig", newline="") as text:
                header = next(csv.reader(text), None)
        except OSError, UnicodeDecodeError, csv.Error:
            raise TidyError("the file is not a readable CSV") from None
        if header is None:
            raise TidyError("the CSV is empty")
        names = [name.strip() for name in header]
        missing = [theirs for theirs, _ in COLUMNS if theirs not in names]
        if missing:
            raise TidyError("column missing from the CSV: " + ", ".join(missing))
        if len(set(names)) != len(names):
            raise TidyError("the CSV header repeats a column name")
        return [names.index(theirs) for theirs, _ in COLUMNS]

    def _rows(self, raw: Path, positions: list[int]) -> Iterator[tuple[str | None, ...]]:
        try:
            with raw.open(encoding="utf-8-sig", newline="") as text:
                reader = csv.reader(text)
                next(reader)
                # Row numbers count the header as row 1, as a spreadsheet would.
                for number, line in enumerate(reader, start=2):
                    yield self._row(line, positions, number)
        except OSError, UnicodeDecodeError, csv.Error:
            raise TidyError("the CSV could not be read") from None

    @staticmethod
    def _row(line: list[str], positions: list[int], number: int) -> tuple[str | None, ...]:
        if not line:
            raise TidyError(f"row {number} is empty")
        if len(line) <= max(positions):
            raise TidyError(f"row {number} has too few cells")
        out: list[str | None] = []
        for (_, ours), position in zip(COLUMNS, positions, strict=True):
            cell = line[position].strip()
            if cell == "":
                out.append(None)
            elif ours in _TEXT_COLUMNS:
                out.append(cell)
            else:
                pattern = _DECIMAL if _is_decimal_column(ours) else _WHOLE_NUMBER
                if not pattern.fullmatch(cell):
                    # The cell's text is a value, so only its place is named.
                    kind = "a number" if _is_decimal_column(ours) else "a whole number"
                    raise TidyError(f"row {number}, column {ours}: not {kind}")
                out.append(cell)
        return tuple(out)


ADAPTER = IodAdapter()
