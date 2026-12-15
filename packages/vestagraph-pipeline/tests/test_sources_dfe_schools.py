"""The DfE Get Information about Schools adapter (batch 6, 6B, issue #129).

Samples are synthetic (tests/samples/README.md): made-up school names, URNs and coordinates in the
publisher's header order and spelling. No real establishment and no real person is in this file.

Worked by hand from `sample_rows()` (each row is judged against the kept and dropped codes the
founder ruled on 14 Dec 2026; the module docstring lists them):

* URN 900001, an open community primary (type 01, phase Primary): kept. Opened "01-09-1950",
  stored as 1950-09-01. Point 530000, 180000.
* URN 900002, an open other independent school (type 11): kept (independent schools are in).
* URN 900003, an open community special school (type 07): kept.
* URN 900004, a closed community school (status 2): dropped.
* URN 900005, a further education college (type 18): dropped.
* URN 900006, an open academy converter (type 34) with no coordinates: kept, point None, never 0.
* URN 900007, an open Welsh establishment (type 30, region `W`): kept, nation "wales".
* URN 900008, "Open, but proposed to close" (status 3) free school (type 35): kept.
* URN 900009, "Proposed to open" (status 4) community school: dropped.
* URN 900010, open, coordinates `0` and `0`: kept, point None (zero is no place).
So 7 rows are kept: 900001, 900002, 900003, 900006, 900007, 900008, 900010.
"""

import csv
import datetime as dt
import io
import re
import urllib.error
import urllib.request
from datetime import UTC, datetime
from email.message import Message
from pathlib import Path
from typing import Any

import psycopg
import pytest
from edition_support import conn as conn
from edition_support import psycopg_url as psycopg_url
from edition_support import record
from vestagraph_pipeline.column_types import check_value
from vestagraph_pipeline.download import FetchNotFound
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.run import FetchError, TidyError, run_source
from vestagraph_pipeline.sources import dfe_schools as source

PERSON_HEADERS = ["HeadTitle (name)", "HeadFirstName", "HeadLastName", "HeadPreferredJobTitle"]
HEADERS = [
    "URN",
    "LA (code)",
    "LA (name)",
    "EstablishmentName",
    "TypeOfEstablishment (code)",
    "TypeOfEstablishment (name)",
    "EstablishmentTypeGroup (code)",
    "EstablishmentTypeGroup (name)",
    "EstablishmentStatus (code)",
    "EstablishmentStatus (name)",
    "OpenDate",
    "PhaseOfEducation (code)",
    "PhaseOfEducation (name)",
    *PERSON_HEADERS,
    "SchoolWebsite",
    "GOR (code)",
    "GOR (name)",
    "Easting",
    "Northing",
]
SYNTHETIC_PEOPLE = {
    "HeadTitle (name)": "Dr",
    "HeadFirstName": "Zzfirstname",
    "HeadLastName": "Zzlastname",
    "HeadPreferredJobTitle": "Zzjobtitle",
}


def make_row(urn: str, **cells: str) -> dict[str, str]:
    row = {
        "URN": urn,
        "LA (code)": "999",
        "LA (name)": "Testshire",
        "EstablishmentName": f"Testville School {urn}",
        "TypeOfEstablishment (code)": "01",
        "TypeOfEstablishment (name)": "Community school",
        "EstablishmentTypeGroup (code)": "4",
        "EstablishmentTypeGroup (name)": "Local authority maintained schools",
        "EstablishmentStatus (code)": "1",
        "EstablishmentStatus (name)": "Open",
        "OpenDate": "01-09-1950",
        "PhaseOfEducation (code)": "2",
        "PhaseOfEducation (name)": "Primary",
        **SYNTHETIC_PEOPLE,
        "SchoolWebsite": "www.example.invalid",
        "GOR (code)": "J",
        "GOR (name)": "South East",
        "Easting": "530000",
        "Northing": "180000",
    }
    row.update(cells)
    return row


def type_cells(code: str, name: str, group: str, group_name: str) -> dict[str, str]:
    return {
        "TypeOfEstablishment (code)": code,
        "TypeOfEstablishment (name)": name,
        "EstablishmentTypeGroup (code)": group,
        "EstablishmentTypeGroup (name)": group_name,
    }


def sample_rows() -> list[dict[str, str]]:
    closed = {"EstablishmentStatus (code)": "2", "EstablishmentStatus (name)": "Closed"}
    return [
        make_row("900001", OpenDate="01-09-1950"),
        make_row(
            "900002",
            **type_cells("11", "Other independent school", "3", "Independent schools"),
            OpenDate="",
        ),
        make_row("900003", **type_cells("07", "Community special school", "5", "Special schools")),
        make_row("900004", **closed),
        make_row("900005", **type_cells("18", "Further education", "1", "Colleges")),
        make_row(
            "900006",
            **type_cells("34", "Academy converter", "10", "Academies"),
            Easting="",
            Northing="",
        ),
        make_row(
            "900007",
            **type_cells("30", "Welsh establishment", "6", "Welsh schools"),
            **{"GOR (code)": "W", "GOR (name)": "Wales (pseudo)", "LA (code)": "601"},
        ),
        make_row(
            "900008",
            **type_cells("35", "Free schools", "11", "Free Schools"),
            **{
                "EstablishmentStatus (code)": "3",
                "EstablishmentStatus (name)": "Open, but proposed to close",
            },
        ),
        make_row(
            "900009",
            **{"EstablishmentStatus (code)": "4", "EstablishmentStatus (name)": "Proposed to open"},
        ),
        make_row("900010", Easting="0", Northing="0"),
    ]


def write_csv(
    path: Path,
    rows: list[dict[str, str]],
    *,
    headers: list[str] | None = None,
    encoding: str = "cp1252",
) -> Path:
    names = headers if headers is not None else HEADERS
    with path.open("w", encoding=encoding, newline="") as out:
        writer = csv.writer(out, quoting=csv.QUOTE_ALL)
        writer.writerow(names)
        for row in rows:
            writer.writerow([row.get(name, "") for name in names])
    return path


def tidy_rows(path: Path) -> tuple[tuple[str, ...], list[dict[str, str | None]]]:
    result = source.ADAPTER.tidy(path)
    columns = tuple(result.columns)
    return columns, [dict(zip(columns, row, strict=True)) for row in result.rows]


def by_urn(rows: list[dict[str, str | None]]) -> dict[str, dict[str, str | None]]:
    return {str(row["urn"]): row for row in rows}


# -- keeping and dropping --------------------------------------------------------------------


def test_tidy_sample_keeps_open_school_types_only(tmp_path: Path) -> None:
    _, rows = tidy_rows(write_csv(tmp_path / "raw", sample_rows()))
    assert [row["urn"] for row in rows] == [
        "900001",
        "900002",
        "900003",
        "900006",
        "900007",
        "900008",
        "900010",
    ]


def test_tidy_closed_college_and_proposed_rows_are_dropped(tmp_path: Path) -> None:
    _, rows = tidy_rows(write_csv(tmp_path / "raw", sample_rows()))
    kept = by_urn(rows)
    for dropped in ("900004", "900005", "900009"):
        assert dropped not in kept


def test_tidy_open_but_proposed_to_close_is_kept_with_its_status(tmp_path: Path) -> None:
    _, rows = tidy_rows(write_csv(tmp_path / "raw", sample_rows()))
    row = by_urn(rows)["900008"]
    assert row["status_code"] == "3"
    assert row["status_name"] == "Open, but proposed to close"


@pytest.mark.parametrize(
    ("code", "group"),
    [
        ("11", "3"),  # independent: kept
        ("06", "3"),  # city technology college: kept
        ("01", "4"),
        ("14", "4"),  # pupil referral unit
        ("15", "4"),  # local authority nursery
        ("07", "5"),
        ("10", "5"),
        ("34", "10"),
        ("42", "10"),  # academy alternative provision converter
        ("35", "11"),
        ("40", "11"),  # university technical college
        ("30", "6"),  # Welsh establishment: kept, nation applied by the reader
    ],
)
def test_tidy_each_kept_type_code_is_kept(code: str, group: str, tmp_path: Path) -> None:
    row = make_row("900100", **type_cells(code, "Made-up type", group, "Made-up group"))
    _, rows = tidy_rows(write_csv(tmp_path / "raw", [row]))
    assert [r["type_code"] for r in rows] == [code]


@pytest.mark.parametrize(
    ("code", "group"),
    [
        ("18", "1"),  # further education
        ("31", "1"),  # sixth form centre
        ("29", "2"),  # university
        ("45", "10"),  # academy 16-19 converter
        ("46", "10"),
        ("57", "10"),
        ("39", "11"),  # free school 16 to 19
        ("32", "9"),  # special post 16
        ("24", "9"),  # secure unit
        ("25", "9"),  # offshore
        ("26", "9"),  # service children's education
        ("27", "9"),  # miscellaneous
        ("37", "9"),  # British school overseas
        ("56", "9"),  # other government department
        ("49", "13"),  # online provider
    ],
)
def test_tidy_each_dropped_type_code_is_dropped(code: str, group: str, tmp_path: Path) -> None:
    row = make_row("900100", **type_cells(code, "Made-up type", group, "Made-up group"))
    keep = make_row("900101")
    _, rows = tidy_rows(write_csv(tmp_path / "raw", [row, keep]))
    assert [r["urn"] for r in rows] == ["900101"]


def test_tidy_every_code_is_either_kept_or_dropped_never_both() -> None:
    assert not set(source.KEPT_TYPE_CODES) & set(source.DROPPED_TYPE_CODES)


def test_tidy_unknown_type_code_fails_naming_the_code(tmp_path: Path) -> None:
    row = make_row("900100", **type_cells("99", "A new type", "4", "Made-up group"))
    result = source.ADAPTER.tidy(write_csv(tmp_path / "raw", [row]))
    with pytest.raises(TidyError) as raised:
        list(result.rows)
    assert "99" in str(raised.value)


def test_tidy_unknown_status_code_fails(tmp_path: Path) -> None:
    row = make_row("900100", **{"EstablishmentStatus (code)": "7"})
    with pytest.raises(TidyError):
        list(source.ADAPTER.tidy(write_csv(tmp_path / "raw", [row])).rows)


# -- what is kept per school -----------------------------------------------------------------


def test_tidy_kept_columns_are_the_published_facts(tmp_path: Path) -> None:
    columns, rows = tidy_rows(write_csv(tmp_path / "raw", sample_rows()))
    assert columns == source.COLUMNS
    first = by_urn(rows)["900001"]
    assert first == {
        "urn": "900001",
        "name": "Testville School 900001",
        "type_code": "01",
        "type_name": "Community school",
        "type_group_code": "4",
        "type_group_name": "Local authority maintained schools",
        "status_code": "1",
        "status_name": "Open",
        "phase_code": "2",
        "phase_name": "Primary",
        "easting": "530000",
        "northing": "180000",
        "la_code": "999",
        "la_name": "Testshire",
        "region_code": "J",
        "region_name": "South East",
        "nation": "england",
        "open_date": "1950-09-01",
    }


def test_tidy_missing_open_date_is_none(tmp_path: Path) -> None:
    _, rows = tidy_rows(write_csv(tmp_path / "raw", sample_rows()))
    assert by_urn(rows)["900002"]["open_date"] is None


def test_tidy_welsh_establishment_keeps_its_nation(tmp_path: Path) -> None:
    _, rows = tidy_rows(write_csv(tmp_path / "raw", sample_rows()))
    welsh = by_urn(rows)["900007"]
    assert welsh["nation"] == "wales"
    assert welsh["region_name"] == "Wales (pseudo)"


def test_tidy_region_not_applicable_has_no_nation(tmp_path: Path) -> None:
    row = make_row("900100", **{"GOR (code)": "Z", "GOR (name)": "Not Applicable"})
    _, rows = tidy_rows(write_csv(tmp_path / "raw", [row]))
    assert rows[0]["nation"] is None


def test_tidy_no_coordinates_is_none_never_zero(tmp_path: Path) -> None:
    _, rows = tidy_rows(write_csv(tmp_path / "raw", sample_rows()))
    kept = by_urn(rows)
    assert kept["900006"]["easting"] is None
    assert kept["900006"]["northing"] is None


def test_tidy_zero_coordinates_are_none_never_a_place(tmp_path: Path) -> None:
    _, rows = tidy_rows(write_csv(tmp_path / "raw", sample_rows()))
    assert by_urn(rows)["900010"]["easting"] is None
    assert by_urn(rows)["900010"]["northing"] is None


def test_tidy_one_coordinate_missing_makes_no_point(tmp_path: Path) -> None:
    row = make_row("900100", Northing="")
    _, rows = tidy_rows(write_csv(tmp_path / "raw", [row]))
    assert rows[0]["easting"] is None
    assert rows[0]["northing"] is None


def test_tidy_coordinate_not_a_number_fails_without_the_value(tmp_path: Path) -> None:
    row = make_row("900100", Easting="SECRET")
    with pytest.raises(TidyError) as raised:
        list(source.ADAPTER.tidy(write_csv(tmp_path / "raw", [row])).rows)
    assert "SECRET" not in str(raised.value)
    assert "easting" in str(raised.value)


def test_tidy_urn_not_digits_fails(tmp_path: Path) -> None:
    with pytest.raises(TidyError):
        list(source.ADAPTER.tidy(write_csv(tmp_path / "raw", [make_row("ABC")])).rows)


def test_tidy_open_date_not_a_date_fails(tmp_path: Path) -> None:
    row = make_row("900100", OpenDate="31-02-2020")
    with pytest.raises(TidyError):
        list(source.ADAPTER.tidy(write_csv(tmp_path / "raw", [row])).rows)


def test_tidy_values_fit_their_declared_types(tmp_path: Path) -> None:
    columns, rows = tidy_rows(write_csv(tmp_path / "raw", sample_rows()))
    for name, kind in source.COLUMN_TYPES.items():
        assert name in columns
        for row in rows:
            value = row[name]
            assert value is None or check_value(kind, value)


def test_tidy_declares_urn_unique_and_a_point_index(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(write_csv(tmp_path / "raw", sample_rows()))
    assert tuple(result.unique_columns) == ("urn",)
    assert set(result.index_columns) <= set(result.columns)
    assert result.index_columns


# -- privacy ---------------------------------------------------------------------------------


def test_tidy_person_named_columns_never_reach_the_table(tmp_path: Path) -> None:
    columns, rows = tidy_rows(write_csv(tmp_path / "raw", sample_rows()))
    lowered = [name.lower() for name in columns]
    for word in ("head", "title", "first", "last", "person", "contact", "telephone"):
        assert not any(word in name for name in lowered), word
    stored = {str(value) for row in rows for value in row.values()}
    for person_value in SYNTHETIC_PEOPLE.values():
        assert person_value not in stored


def test_tidy_every_kept_header_is_on_the_allow_list_not_a_person_column() -> None:
    published = {theirs for theirs, _ in source.HEADERS}
    assert not published & set(PERSON_HEADERS)
    people_shaped = re.compile(r"head|propr|props|contact|email|tel|inspector", re.IGNORECASE)
    assert not [name for name in published if people_shaped.search(name)]


# -- fail closed on the file's shape ---------------------------------------------------------


def test_tidy_renamed_header_fails_naming_it(tmp_path: Path) -> None:
    headers = [h.replace("EstablishmentName", "SchoolName") for h in HEADERS]
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(write_csv(tmp_path / "raw", sample_rows(), headers=headers))
    assert "EstablishmentName" in str(raised.value)
    assert "Testville" not in str(raised.value)


def test_tidy_repeated_header_fails(tmp_path: Path) -> None:
    with pytest.raises(TidyError):
        source.ADAPTER.tidy(write_csv(tmp_path / "raw", sample_rows(), headers=[*HEADERS, "URN"]))


def test_tidy_row_with_too_few_cells_fails(tmp_path: Path) -> None:
    path = write_csv(tmp_path / "raw", [make_row("900100")])
    with path.open("a", encoding="cp1252", newline="") as out:
        out.write('"900101","999"\r\n')
    with pytest.raises(TidyError):
        list(source.ADAPTER.tidy(path).rows)


def test_tidy_empty_file_fails(tmp_path: Path) -> None:
    path = tmp_path / "raw"
    path.write_bytes(b"")
    with pytest.raises(TidyError):
        source.ADAPTER.tidy(path)


def test_tidy_file_with_no_kept_school_fails(tmp_path: Path) -> None:
    closed = make_row("900100", **{"EstablishmentStatus (code)": "2"})
    with pytest.raises(TidyError):
        list(source.ADAPTER.tidy(write_csv(tmp_path / "raw", [closed])).rows)


def test_tidy_cp1252_text_is_decoded_as_cp1252(tmp_path: Path) -> None:
    row = make_row("900100", EstablishmentName="Café Testville \u2019s School")
    _, rows = tidy_rows(write_csv(tmp_path / "raw", [row]))
    assert rows[0]["name"] == "Café Testville \u2019s School"


def test_tidy_bytes_cp1252_cannot_decode_fail_the_tidy(tmp_path: Path) -> None:
    path = write_csv(tmp_path / "raw", [make_row("900100")])
    path.write_bytes(path.read_bytes().replace(b"Testville", b"Test\x81ville"))
    with pytest.raises(TidyError):
        list(source.ADAPTER.tidy(path).rows)


def test_tidy_publisher_date_is_none_when_the_file_carries_none(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(write_csv(tmp_path / "raw", sample_rows()))
    assert result.publisher_date is None


# -- fetch -----------------------------------------------------------------------------------

TODAY = dt.date(2026, 12, 14)


def fake_download(
    monkeypatch: pytest.MonkeyPatch,
    answers: dict[str, bytes | Exception],
) -> list[str]:
    seen: list[str] = []

    def download(url: str, dest: Path, *, max_bytes: int, timeout: float) -> None:
        seen.append(url)
        answer = answers.get(url[-12:-4])
        if answer is None:
            raise FetchNotFound("the download was not found")
        if isinstance(answer, Exception):
            raise answer
        dest.write_bytes(answer)

    monkeypatch.setattr(source, "download_https", download)
    monkeypatch.setattr(source, "_today", lambda: TODAY)
    return seen


def sample_bytes(headers: list[str] | None = None) -> bytes:
    names = headers if headers is not None else HEADERS
    out = io.StringIO()
    writer = csv.writer(out, quoting=csv.QUOTE_ALL, lineterminator="\r\n")
    writer.writerow(names)
    for row in sample_rows():
        writer.writerow([row.get(name, "") for name in names])
    return out.getvalue().encode("cp1252")


GOOD = sample_bytes()


def test_fetch_downloads_todays_file_by_plain_https(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen = fake_download(monkeypatch, {"20261214": GOOD})
    dest = tmp_path / "raw"
    source.ADAPTER.fetch(dest)
    assert seen == [
        "https://ea-edubase-api-prod.azurewebsites.net/edubase/downloads/public/"
        "edubasealldata20261214.csv"
    ]
    header = dest.read_bytes().decode("cp1252").splitlines()[0]
    assert header == ",".join(f'"{name}"' for name in HEADERS if name in source.ALLOW_LIST)


def test_fetch_falls_back_day_by_day_when_a_file_is_not_there_yet(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen = fake_download(monkeypatch, {"20261212": GOOD})
    source.ADAPTER.fetch(tmp_path / "raw")
    assert [u[-12:-4] for u in seen] == ["20261214", "20261213", "20261212"]


def test_fetch_gives_up_after_the_pinned_number_of_days(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen = fake_download(monkeypatch, {"20261210": GOOD})
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(tmp_path / "raw")
    assert len(seen) == source.FETCH_DAYS == 3


def test_fetch_server_error_fails_at_once_without_trying_older_days(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen = fake_download(monkeypatch, {"20261214": FetchError("the download failed")})
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(tmp_path / "raw")
    assert len(seen) == 1


@pytest.mark.parametrize(
    "body", [b"<html>blocked</html>", b"", b'"Name","Other"\r\n"1","2"\r\n'], ids=str
)
def test_fetch_body_that_is_not_the_csv_fails(
    body: bytes, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    fake_download(monkeypatch, {"20261214": body})
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(tmp_path / "raw")


def test_fetch_address_is_https_on_the_published_downloads_host_only() -> None:
    assert source.DOWNLOAD_URL.startswith("https://ea-edubase-api-prod.azurewebsites.net/")
    assert "get-information-schools" not in source.DOWNLOAD_URL


@pytest.mark.parametrize("status", [403, 429])
def test_fetch_throttled_or_refused_fails_at_once_with_one_request(
    status: int, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: list[str] = []

    def refuse(request: urllib.request.Request, *_: object, **__: object) -> None:
        calls.append(request.full_url)
        raise urllib.error.HTTPError(request.full_url, status, "message", Message(), None)

    monkeypatch.setattr(urllib.request, "urlopen", refuse)
    monkeypatch.setattr(source, "_today", lambda: TODAY)
    with pytest.raises(FetchError) as raised:
        source.ADAPTER.fetch(tmp_path / "raw")
    assert not isinstance(raised.value, FetchNotFound)
    assert len(calls) == 1
    assert calls[0].endswith("edubasealldata20261214.csv")


def test_fetch_stored_copy_has_no_person_column_and_no_person_value(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    class Response(io.BytesIO):
        def geturl(self) -> str:
            return source.DOWNLOAD_URL

        def __enter__(self) -> Response:
            return self

        def __exit__(self, *_: object) -> None:
            self.close()

    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Response(GOOD))
    monkeypatch.setattr(source, "_today", lambda: TODAY)
    dest = tmp_path / "raw"
    source.ADAPTER.fetch(dest)
    stored = dest.read_bytes()
    header = stored.decode("cp1252").splitlines()[0]
    for name in PERSON_HEADERS:
        assert name not in header
    for value in SYNTHETIC_PEOPLE.values():
        assert value.encode() not in stored
    assert b"example.invalid" not in stored  # the website column is not allow-listed either
    assert b"Testville School 900001" in stored
    # The stored copy still tidies to the same schools.
    assert [r["urn"] for r in tidy_rows(dest)[1]][:2] == ["900001", "900002"]


def test_fetch_deletes_the_original_download(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    downloads: list[Path] = []

    def download(url: str, dest: Path, *, max_bytes: int, timeout: float) -> None:
        downloads.append(dest)
        dest.write_bytes(GOOD)

    monkeypatch.setattr(source, "download_https", download)
    monkeypatch.setattr(source, "_today", lambda: TODAY)
    source.ADAPTER.fetch(tmp_path / "raw")
    assert downloads
    assert not downloads[0].exists()
    assert sorted(p.name for p in tmp_path.iterdir()) == ["raw"]


@pytest.mark.parametrize("missing", ["EstablishmentName", "Easting"])
def test_fetch_missing_required_column_fails_naming_it_and_leaves_no_file(
    missing: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    body = sample_bytes([h for h in HEADERS if h != missing])
    downloads: list[Path] = []

    def download(url: str, dest: Path, *, max_bytes: int, timeout: float) -> None:
        downloads.append(dest)
        dest.write_bytes(body)

    monkeypatch.setattr(source, "download_https", download)
    monkeypatch.setattr(source, "_today", lambda: TODAY)
    dest = tmp_path / "raw"
    with pytest.raises(FetchError) as raised:
        source.ADAPTER.fetch(dest)
    assert missing in str(raised.value)
    assert "Testville" not in str(raised.value)
    assert not dest.exists()
    assert not downloads[0].exists()


def test_fetch_undecodable_bytes_fail_closed_and_leave_no_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    body = GOOD.replace(b"Testville", b"Test\x81ville", 1)

    def download(url: str, dest: Path, *, max_bytes: int, timeout: float) -> None:
        dest.write_bytes(body)

    monkeypatch.setattr(source, "download_https", download)
    monkeypatch.setattr(source, "_today", lambda: TODAY)
    dest = tmp_path / "raw"
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(dest)
    assert not dest.exists()


class RecordingStore(LocalRawStore):
    """A local raw store that keeps a copy of every byte string it is asked to store."""

    def __init__(self, root: Path) -> None:
        super().__init__(root)
        self.stored: list[bytes] = []

    def put_file(self, source: str, path: Path) -> str:
        self.stored.append(path.read_bytes())
        return super().put_file(source, path)


def test_run_source_raw_store_never_receives_a_person_named_column(
    conn: psycopg.Connection[Any], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Decision 0061: R2 holds no personal data. `run_source` stores the file `fetch` wrote."""

    def download(url: str, dest: Path, *, max_bytes: int, timeout: float) -> None:
        dest.write_bytes(GOOD)

    monkeypatch.setattr(source, "download_https", download)
    monkeypatch.setattr(source, "_today", lambda: TODAY)
    store = RecordingStore(tmp_path / "store")
    run_source(conn, store, record(), source.ADAPTER, datetime(2026, 12, 14, tzinfo=UTC))
    assert store.stored, "the run never reached the raw store"
    for stored in store.stored:
        header = stored.decode("cp1252").splitlines()[0]
        for name in PERSON_HEADERS:
            assert name not in header
        for value in SYNTHETIC_PEOPLE.values():
            assert value.encode() not in stored
