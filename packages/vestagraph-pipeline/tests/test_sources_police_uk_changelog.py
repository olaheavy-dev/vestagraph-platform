"""The police.uk changelog adapter (DA-43, plan task R6b).

The samples are synthetic (tests/samples/README.md): the shape of the changelog page and of the
forces list, with made-up forces. Worked by hand from `police_uk_changelog_synthetic_good.html`
and `..._forces.json` (the list has force-a "Force A Police", force-b "Force B Constabulary" and
force-c "Force C & D Police"):

* the newest month heading is October 2026, so the month is `2026-10` and `publisher_date` is
  2026-10-01 (September 2026, further down, is not read);
* its four entries: Force A, crime not provided: named (`force-a`); Force B, stop and search not
  provided: recognised, not about crime, left out; "Force C and D", crime and outcome refresh:
  named (`force-c`, the list writes the name with "&", the page with "and"); Force B, outcome
  refresh: left out;
* so the rows are `("2026-10", "force-a")` and `("2026-10", "force-c")`, and force-b (named only
  for September's crime, and for October's other data) is not among them.
"""

import json
import urllib.request
from datetime import date
from pathlib import Path

import pytest
from vestagraph_pipeline.run import FetchError, TidyError
from vestagraph_pipeline.sources import police_uk_changelog as source

SAMPLES = Path(__file__).parent / "samples"
PAGE = (SAMPLES / "police_uk_changelog_synthetic_good.html").read_text(encoding="utf-8")
FORCES = (SAMPLES / "police_uk_changelog_synthetic_forces.json").read_text(encoding="utf-8")


def raw_file(tmp_path: Path, page: str = PAGE, forces: str = FORCES) -> Path:
    raw = tmp_path / "raw"
    raw.write_text(json.dumps({"changelog": page, "forces": forces}), encoding="utf-8")
    return raw


def tidy_rows(raw: Path) -> list[tuple[str, ...]]:
    return list(source.ADAPTER.tidy(raw).rows)


def entry_page(*entries: str, heading: str = "October 2026") -> str:
    items = "".join(f"<li>{entry}</li>" for entry in entries)
    return f'<h2 id="known-issues">Known Issues</h2><h2>{heading}</h2><ul>{items}</ul>'


def test_changelog_good_page_forces_for_latest_month(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(raw_file(tmp_path))
    assert list(result.columns) == ["month", "force"]
    assert list(result.rows) == [("2026-10", "force-a"), ("2026-10", "force-c")]
    assert result.publisher_date == date(2026, 10, 1)


def test_changelog_no_entry_for_month_empty_set_recorded(tmp_path: Path) -> None:
    """A newer heading with no list, or with only entries about other data, names no force: no
    rows, but the edition still says which month it is for."""
    empty = '<h2 id="known-issues">Known Issues</h2><h2>November 2026</h2>' + entry_page(
        "Force A Police: Crime data not provided for October 2026."
    )
    result = source.ADAPTER.tidy(raw_file(tmp_path, empty))
    assert list(result.rows) == []
    assert result.publisher_date == date(2026, 11, 1)

    other = entry_page("Force B Constabulary: Stop and search data refresh for September 2026.")
    result = source.ADAPTER.tidy(raw_file(tmp_path, other))
    assert list(result.rows) == []
    assert result.publisher_date == date(2026, 10, 1)


@pytest.mark.parametrize(
    "page",
    [
        # The headings stop being h2: no month heading is found.
        PAGE.replace("<h2", "<h3").replace("</h2>", "</h3>"),
        # A heading that is not a month.
        entry_page("Force A Police: Crime data refresh for May 2026.", heading="Recent changes"),
        # Months out of order (an older month first).
        PAGE.replace("October 2026", "August 2026"),
        # An entry with no force name.
        entry_page("Crime data refresh for May 2026."),
        # An entry that is not about a refresh or a month not provided.
        entry_page("Force A Police: Crime data is now shown on the map."),
        # An entry about data this adapter does not recognise.
        entry_page("Force A Police: Neighbourhood data refresh for May 2026."),
        # Markup that nests one entry inside another.
        entry_page("Force A Police: Crime data refresh for May 2026.<li>x</li>"),
        # No page at all.
        "",
        # C1: entries move out of list items, so every month looks empty (a fail-open edition).
        PAGE.replace("<li>", "<p>").replace("</li>", "</p>"),
        PAGE.replace("<li>", "<div>").replace("</li>", "</div>"),
        # Text under the newest heading that is not a list item.
        PAGE.replace(
            '<h2 id="october-2026">October 2026</h2>',
            '<h2 id="october-2026">October 2026</h2><p>Crime data for Force A Police is late.</p>',
        ),
        # N1: two entries in one list item (the second force would be missed).
        entry_page(
            "Force B Constabulary: Stop and search data not provided for October 2026."
            "<br>Force A Police: Crime data not provided for October 2026."
        ),
        # N2: only the newest heading stops being an h2 (the edition would go back a month).
        PAGE.replace(
            '<h2 id="october-2026">October 2026</h2>', '<h3 id="october-2026">October 2026</h3>'
        ),
        # Headings but no entry anywhere.
        '<h2 id="known-issues">Known Issues</h2><h2>October 2026</h2><h2>September 2026</h2>',
    ],
    ids=[
        "headings-not-h2",
        "heading-not-a-month",
        "months-out-of-order",
        "entry-without-force",
        "entry-not-a-refresh",
        "entry-other-data",
        "nested-entry",
        "empty-page",
        "entries-in-p",
        "entries-in-div",
        "stray-text-under-newest-month",
        "two-entries-in-one-item",
        "newest-heading-not-h2",
        "no-entry-in-any-month",
    ],
)
def test_changelog_layout_change_fails_closed(tmp_path: Path, page: str) -> None:
    with pytest.raises(TidyError):
        tidy_rows(raw_file(tmp_path, page))


def test_changelog_unreadable_file_fails_closed(tmp_path: Path) -> None:
    for content in ("not json", json.dumps({"changelog": PAGE}), json.dumps({"changelog": 5})):
        raw = tmp_path / "raw"
        raw.write_text(content, encoding="utf-8")
        with pytest.raises(TidyError):
            tidy_rows(raw)
    with pytest.raises(TidyError):
        tidy_rows(tmp_path / "missing")


def test_changelog_unknown_force_name_fails_closed(tmp_path: Path) -> None:
    page = entry_page("Force Z Police: Crime data not provided for October 2026.")
    with pytest.raises(TidyError) as raised:
        tidy_rows(raw_file(tmp_path, page))
    # The page's own text is a value: it is not repeated in the message.
    assert "Force Z" not in str(raised.value)


def test_changelog_forces_list_wrong_shape_fails_closed(tmp_path: Path) -> None:
    for forces in ("[]", "{}", '[{"id": "force-a"}]', '[{"id": "Force A", "name": "A"}]', "nope"):
        with pytest.raises(TidyError):
            tidy_rows(raw_file(tmp_path, PAGE, forces))
    twice = '[{"id": "a", "name": "A Police"}, {"id": "b", "name": "a  police"}]'
    with pytest.raises(TidyError):
        tidy_rows(raw_file(tmp_path, PAGE, twice))


def test_changelog_written_by_hand_names_resolve(tmp_path: Path) -> None:
    """Two names the real page and the real list spell differently, and the transport police."""
    forces = json.dumps(
        [{"id": "humberside", "name": "Humberside Police"}, {"id": "kent", "name": "Kent Police"}]
    )
    page = entry_page(
        "Humberside Constabulary: Crime data refresh for September 2026.",
        "British Transport Police: Crime data not provided for October 2026.",
    )
    assert tidy_rows(raw_file(tmp_path, page, forces)) == [
        ("2026-10", "btp"),
        ("2026-10", "humberside"),
    ]
    # If the list no longer holds the name the alias points to, the page's name is unknown.
    with pytest.raises(TidyError):
        tidy_rows(raw_file(tmp_path, page, json.dumps([{"id": "kent", "name": "Kent Police"}])))


def test_changelog_force_named_twice_is_one_row(tmp_path: Path) -> None:
    page = entry_page(
        "Force A Police: Crime data refresh for May 2026.",
        "Force A Police: Crime and outcome data not provided for October 2026.",
    )
    assert tidy_rows(raw_file(tmp_path, page)) == [("2026-10", "force-a")]


# -- fetch ------------------------------------------------------------------------------------


class Response:
    def __init__(self, body: bytes, url: str) -> None:
        self.body = body
        self.url = url
        self.position = 0

    def geturl(self) -> str:
        return self.url

    def read(self, size: int) -> bytes:
        chunk = self.body[self.position : self.position + size]
        self.position += size
        return chunk

    def __enter__(self) -> Response:
        return self

    def __exit__(self, *_: object) -> None:
        return None


def test_changelog_fetch_writes_both_texts(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    bodies = {source.CHANGELOG_URL: PAGE, source.FORCES_URL: FORCES}

    def urlopen(request: urllib.request.Request, timeout: float) -> Response:
        return Response(bodies[request.full_url].encode(), request.full_url)

    monkeypatch.setattr(urllib.request, "urlopen", urlopen)
    dest = tmp_path / "raw"
    source.ADAPTER.fetch(dest)
    assert json.loads(dest.read_text(encoding="utf-8")) == {"changelog": PAGE, "forces": FORCES}
    assert tidy_rows(dest) == [("2026-10", "force-a"), ("2026-10", "force-c")]


def test_changelog_fetch_failure_fails_closed(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A failed or oversized download is a `FetchError` and leaves no file for `tidy` to read; a
    page that is not UTF-8 is one too. Either way no list is produced."""

    def refuse(request: urllib.request.Request, timeout: float) -> Response:
        raise OSError("down")

    monkeypatch.setattr(urllib.request, "urlopen", refuse)
    dest = tmp_path / "raw"
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(dest)
    assert not dest.exists()

    monkeypatch.setattr(
        urllib.request, "urlopen", lambda r, timeout: Response(PAGE.encode(), r.full_url)
    )
    monkeypatch.setattr(source, "_MAX_CHANGELOG_BYTES", 10)
    with pytest.raises(FetchError, match="larger"):
        source.ADAPTER.fetch(dest)

    monkeypatch.setattr(
        urllib.request, "urlopen", lambda r, timeout: Response(b"\xff\xfe", r.full_url)
    )
    monkeypatch.setattr(source, "_MAX_CHANGELOG_BYTES", 4 * 1024 * 1024)
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(dest)
    assert not dest.exists()


def test_changelog_forces_list_now_holding_btp_fails_closed(tmp_path: Path) -> None:
    """If police.uk adds the transport police to its list, the hand-written `btp` is reviewed."""
    forces = json.dumps([{"id": "transport", "name": "British Transport Police"}])
    with pytest.raises(TidyError):
        tidy_rows(raw_file(tmp_path, PAGE, forces))


def test_changelog_unknown_name_in_entry_not_about_crime_is_skipped(tmp_path: Path) -> None:
    """P2-1: a name the adapter does not know in a stop-and-search or outcome entry cannot affect
    crime, so it gives no error; the same name in a crime entry still fails closed."""
    other = entry_page(
        "Force Z Police: Stop and search data refresh for September 2026.",
        "Force Y Police: Outcome data not provided for October 2026.",
        "Force A Police: Crime data not provided for October 2026.",
    )
    assert tidy_rows(raw_file(tmp_path, other)) == [("2026-10", "force-a")]
    crime = entry_page("Force Z Police: Crime and outcome data refresh for September 2026.")
    with pytest.raises(TidyError):
        tidy_rows(raw_file(tmp_path, crime))


def test_changelog_unknown_name_still_needs_a_verb_and_a_known_kind(tmp_path: Path) -> None:
    """The skip is only for entries the adapter recognises as other data."""
    for text in (
        "Force Z Police: Stop and search data is now on the map.",
        "Force Z Police: Neighbourhood data refresh for May 2026.",
    ):
        with pytest.raises(TidyError):
            tidy_rows(raw_file(tmp_path, entry_page(text)))


def test_changelog_observed_name_variants_resolve(tmp_path: Path) -> None:
    """P2-1: spellings seen on the live page (12 Dec 2026) map to the list's names."""
    forces = json.dumps(
        [
            {"id": "hertfordshire", "name": "Hertfordshire Constabulary"},
            {"id": "derbyshire", "name": "Derbyshire Constabulary"},
            {"id": "city-of-london", "name": "City of London Police"},
            {"id": "cheshire", "name": "Cheshire Constabulary"},
        ]
    )
    page = entry_page(
        "Hertfordshire Police: Crime data refresh for May 2026.",
        "Derbyshire Police: Crime data refresh for May 2026.",
        "City of London: Crime data refresh for May 2026.",
        "Cheshire Police: Crime data not provided for October 2026.",
    )
    assert [force for _, force in tidy_rows(raw_file(tmp_path, page, forces))] == [
        "cheshire",
        "city-of-london",
        "derbyshire",
        "hertfordshire",
    ]


def test_changelog_space_before_colon_is_read_and_checked(tmp_path: Path) -> None:
    """P3-1: "Force A Police : Crime ..." names force-a, and a second entry after a space-colon
    still fails closed."""
    page = entry_page("Force A Police : Crime data not provided for October 2026.")
    assert tidy_rows(raw_file(tmp_path, page)) == [("2026-10", "force-a")]
    two = entry_page(
        "Force B Constabulary: Stop and search data not provided for October 2026."
        "<br>Force A Police : Crime data not provided for October 2026."
    )
    with pytest.raises(TidyError):
        tidy_rows(raw_file(tmp_path, two))


def test_changelog_crimes_plural_counts_as_crime(tmp_path: Path) -> None:
    """P3-2: "Outcome and crimes data refresh" names its force."""
    page = entry_page("Force A Police: Outcome and crimes data refresh for September 2026.")
    assert tidy_rows(raw_file(tmp_path, page)) == [("2026-10", "force-a")]
