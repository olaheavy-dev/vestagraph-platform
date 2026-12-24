"""The source licence register (DA-05, decisions 0061 and 0070 DA-39; group B plan Task 2).

``reference/source-register.json`` holds one record per source. Only the founder sets a record to
``cleared`` (0061), so the expected status of each record is written here by hand from the
decisions' own tables, not read back from the file (rule 2 on test expectations: worked out
independently, so a wrong register cannot confirm itself):

* Decision 0070, "Cleared" table (prompt windows "Licences 1" to "Licences 4"): 13 sources.
* Decision 0061, point 5 (20 Nov 2026): BODS, the DfT connectivity metric, and the map layers for
  flood zones and noise.
* Decision 0070, "Cleared on condition": 5 sources, each ``open`` until the agent records the
  publisher's address, the date read and the quoted licence line.
* Decision 0070, Consequences, "still to decide": ``open``, no decision.
"""

import copy
import json
import re
from collections.abc import Callable
from pathlib import Path

from fixtures_support import (
    Json,
    copy_fixture_folders,
    fixtures_directory,
    mentions,
    read_file,
    schema_directory,
)
from vestagraph_fixture_validator.validator import (
    FixtureProblem,
    validate_fixtures,
    validate_instance,
)

CLEARED_BY_0070 = {
    "ons-postcode-directory",
    "ea-flood-risk-postcode",
    "police-uk-crime",
    "naptan-stops",
    "dfe-schools",
    "dfe-school-applications",
    "mhclg-council-tax",
    "ons-affordability",
    "ons-private-rents",
    "hmlr-price-paid",
    "ofcom-connected-nations",
    "bgs-ukhsa-radon",
    "openstreetmap-england",
}
# The walking times are built from OpenStreetMap, whose share-alike licence 0061 point 7 accepts
# and 0070 clears together with the places ("OpenStreetMap places, and the walking times built
# from it").
CLEARED_WITH_OSM = {"walking-times"}
CLEARED_BY_0061 = {
    "bods-timetables",
    "dft-connectivity",
    "ea-flood-zones",
    "defra-noise-round-4",
}
# Cleared by the founder on 11 Dec 2026 under register line DA-45 (decision 0070's licence
# register): police.uk's changelog, under OGL v3, on the strength of the About page's licence line.
CLEARED_BY_DA45 = {"police-uk-changelog"}
# Cleared on condition (0070) once the agent recorded licenceEvidence from the publisher's page.
CLEARED_ON_CONDITION_MET = {"indices-of-deprivation-2025"}
# Decided on 14 Dec 2026 under register line DA-50 (the 16 open licences; founder, prompt windows
# and follow-ups). Cleared, some with conditions recorded in `restrictions` (the EPC lookup only,
# the childcare filter, the surface-water map layer only).
CLEARED_BY_DA50 = {
    "historic-england-listed-buildings",
    "planning-data-conservation-areas",
    "ea-surface-water",
    "uk-house-price-index",
    "census-2021-tenure",
    "ons-mid-year-population",
    "ons-open-geography",
    "os-open-names",
    "ofsted-inspections",
    "planning-data",
    "boe-bank-rate-and-mortgage-rates",
    "epc-register",
    "ofsted-childcare-register",
}
# Founder, DA-50: "Drop air quality for the MVP" (the data page says "specifically for LAQM
# purposes only"). Blocked, with the decision.
BLOCKED_BY_DA50 = {"defra-air-quality"}
# Still open under 0070's condition: the downloads page states no licence per layer, so no layer
# could be shown to be OGL alone (read 15 Dec 2026).
CONDITIONAL_0070 = {"natural-england-green-space"}
STILL_TO_DECIDE: set[str] = set()
# Cleared by the founder on 24 Dec 2026 under register line DA-57 (prompt window: "Clear it
# (Recommended)"), after the founder read the Open Parliament Licence v3.0 page and pasted it in
# chat (its Cloudflare bot check refuses the agent sandbox; DA-56).
CLEARED_BY_DA57 = {"commons-library-msoa-names"}
# Sources with no decision yet that 0070 did not ask about (none since DA-57).
OPEN_EXTRAS: set[str] = set()

# Update rate and allowed age (DA-40; founder, 8 Dec 2026: "Tighter, by real update rate"). Each
# cadence is the publisher's rate as the repository's research records it (named beside each
# group); the allowed age is the cadence plus a margin: daily 3 days, weekly 10, monthly 45,
# quarterly 120, twice-yearly 240, yearly 400. Where the research records no rate the cadence is
# "unknown" with a conservative 400 days, to be read from the publisher's page at its adapter
# ticket. Worked out here by hand, not read back from the register.
EXPECTED_AGE = {
    "daily": "P3D",
    "weekly": "P10D",
    "monthly": "P45D",
    "quarterly": "P120D",
    "twice-yearly": "P240D",
    "yearly": "P400D",
    "five-yearly": "P2000D",
    "irregular": "P400D",
    "unknown": "P400D",
}
EXPECTED_CADENCE = {
    # data-sources.md: ONSPD "Quarterly (Feb, May, Aug, Nov)"; OS Open Names "updated quarterly";
    # OpenStreetMap places and walking times are our own quarterly loads (0061, DA-06, DA-08).
    "ons-postcode-directory": "quarterly",
    "os-open-names": "quarterly",
    "openstreetmap-england": "quarterly",
    "walking-times": "quarterly",
    # "Monthly updates" (police.uk), monthly CSV (Ofsted), monthly files (Price Paid), monthly
    # (ONS private rents, UK HPI, Bank of England).
    "police-uk-crime": "monthly",
    # The changelog is read each month with the archive (DA-43).
    "police-uk-changelog": "monthly",
    "ofsted-inspections": "monthly",
    "hmlr-price-paid": "monthly",
    "ons-private-rents": "monthly",
    "uk-house-price-index": "monthly",
    "boe-bank-rate-and-mortgage-rates": "monthly",
    # NaPTAN states no rate; monthly is our own choice (founder, 15 Dec 2026: "Monthly, stale
    # after 45 days (Recommended)").
    "naptan-stops": "monthly",
    # "daily public downloads" (GIAS).
    "dfe-schools": "daily",
    # "published twice a year" (Ofcom); "Twice a year, CSV" (Ofsted childcare register).
    "ofcom-connected-nations": "twice-yearly",
    "ofsted-childcare-register": "twice-yearly",
    # Yearly (DfE applications, ONS affordability, MHCLG council tax, ONS mid-year population).
    "dfe-school-applications": "yearly",
    "ons-affordability": "yearly",
    "mhclg-council-tax": "yearly",
    "ons-mid-year-population": "yearly",
    # "Mapping is every 5 years" (Defra round 4 noise).
    "defra-noise-round-4": "five-yearly",
    # "asNeeded" (Environment Agency surface water): no schedule.
    "ea-surface-water": "irregular",
    # "Frequency of update: asNeeded" on the publisher's page, read at its adapter ticket
    # (B2-7a, 9 Dec 2026): no schedule.
    "ea-flood-risk-postcode": "irregular",
}
# Cadence unknown (the research records none). Most are read from the publisher's page at the
# source's adapter ticket; the two in ADAPTER_READ had theirs checked (B2-8, 11 Dec 2026).
UNKNOWN_RATE = {
    "bgs-ukhsa-radon",
    "bods-timetables",
    "dft-connectivity",
    "ea-flood-zones",
    "indices-of-deprivation-2025",
    "planning-data",
    "defra-air-quality",
    "natural-england-green-space",
    "historic-england-listed-buildings",
    "planning-data-conservation-areas",
    "epc-register",
    "census-2021-tenure",
    "ons-open-geography",
    "commons-library-msoa-names",
}

# Adapter built: its note says what was found; the cadence stays unknown (founder's call, DA-40).
ADAPTER_READ = {"dft-connectivity", "indices-of-deprivation-2025"}

OGL_DEFAULT_LINE = (
    "Contains public sector information licensed under the Open Government Licence v3.0."
)
SCHEMA_NAME = "source-register.schema.json"


def _register() -> Json:
    return read_file(fixtures_directory() / "reference" / "source-register.json")


def _records() -> dict[str, Json]:
    return {record["id"]: record for record in _register()["sources"]}


def _problems(document: Json) -> list[FixtureProblem]:
    return validate_instance(document, SCHEMA_NAME, schema_directory())


def _with_record(source_id: str, mutate: Callable[[Json], None]) -> Json:
    document = copy.deepcopy(_register())
    record = next(r for r in document["sources"] if r["id"] == source_id)
    mutate(record)
    return document


def _cleared_id() -> str:
    return "police-uk-crime"


def _open_id() -> str:
    return "natural-england-green-space"


# --- The schema ----------------------------------------------------------------------------


def test_source_register_real_file_is_accepted() -> None:
    assert _problems(_register()) == []


def test_source_register_cleared_without_decision_rejected() -> None:
    def remove_decision(record: Json) -> None:
        del record["statusDecision"]

    assert _problems(_with_record(_cleared_id(), remove_decision))


def test_source_register_cleared_with_null_decision_rejected() -> None:
    def null_decision(record: Json) -> None:
        record["statusDecision"] = None

    assert _problems(_with_record(_cleared_id(), null_decision))


def test_source_register_open_without_decision_accepted() -> None:
    def null_decision(record: Json) -> None:
        record["statusDecision"] = None

    assert _problems(_with_record(_open_id(), null_decision)) == []


def test_source_register_cleared_without_licence_name_rejected() -> None:
    def no_licence(record: Json) -> None:
        record["licence"] = {"name": None, "url": None}

    assert _problems(_with_record(_cleared_id(), no_licence))


def test_source_register_conditional_cleared_without_evidence_rejected() -> None:
    # Decision 0070: a source cleared on condition becomes cleared only once the agent records
    # the publisher's address, the date read and the quoted licence line.
    def clear_without_evidence(record: Json) -> None:
        record["status"] = "cleared"

    assert _problems(_with_record("natural-england-green-space", clear_without_evidence))


def test_source_register_conditional_cleared_with_evidence_accepted() -> None:
    def clear_with_evidence(record: Json) -> None:
        record["status"] = "cleared"
        record["licence"] = {"name": "Synthetic licence name", "url": None}
        record["licenceEvidence"] = {
            "publisherUrl": "https://example.invalid/",
            "dateRead": "2026-12-09",
            "quotedLicenceLine": "Synthetic quoted line",
        }

    assert _problems(_with_record("natural-england-green-space", clear_with_evidence)) == []


def test_source_register_unknown_status_rejected() -> None:
    def unknown(record: Json) -> None:
        record["status"] = "approved"

    assert _problems(_with_record(_open_id(), unknown))


def test_source_register_id_with_capitals_rejected() -> None:
    def capitals(record: Json) -> None:
        record["id"] = "Police-UK-Crime"

    assert _problems(_with_record(_cleared_id(), capitals))


def test_source_register_id_too_short_rejected() -> None:
    def short(record: Json) -> None:
        record["id"] = "a"

    assert _problems(_with_record(_cleared_id(), short))


def test_source_register_allowed_age_not_a_duration_rejected() -> None:
    def bad_age(record: Json) -> None:
        record["allowedAge"] = "45 days"

    assert _problems(_with_record(_cleared_id(), bad_age))


def test_source_register_allowed_age_p45d_accepted() -> None:
    def age(record: Json) -> None:
        record["allowedAge"] = "P45D"

    assert _problems(_with_record(_cleared_id(), age)) == []


def test_source_register_row_change_limit_above_one_rejected() -> None:
    def too_big(record: Json) -> None:
        record["rowChangeLimit"] = 1.5

    assert _problems(_with_record(_cleared_id(), too_big))


def test_source_register_row_change_limit_null_accepted() -> None:
    """DA-46: null means no row-change check for that source (the changelog's)."""

    def none(record: Json) -> None:
        record["rowChangeLimit"] = None

    assert _problems(_with_record("police-uk-changelog", none)) == []


def test_source_register_only_the_changelog_has_no_row_change_limit() -> None:
    """The schema enforces it too (an `if` on the id): DA-46, founder, 11 Dec 2026, "No row-change
    check for it (Recommended)", for the changelog's tiny list only."""
    without = {i for i, r in _records().items() if r["rowChangeLimit"] is None}
    assert without == {"police-uk-changelog"}

    def none(record: Json) -> None:
        record["rowChangeLimit"] = None

    assert _problems(_with_record(_cleared_id(), none)), "null is refused for any other record"


def test_source_register_status_decision_is_a_record_number_or_its_own_register_line() -> None:
    for source_id, record in _records().items():
        decision = record["statusDecision"]
        if decision is None:
            continue
        assert re.fullmatch(r"[0-9]{4}", decision["decision"]) or (
            decision["decision"] == decision["register"]
        ), source_id


def test_source_register_licence_evidence_missing_quote_rejected() -> None:
    def partial(record: Json) -> None:
        record["licenceEvidence"] = {
            "publisherUrl": "https://example.invalid/",
            "dateRead": "2026-12-09",
        }

    assert _problems(_with_record(_open_id(), partial))


def test_source_register_unknown_field_rejected() -> None:
    def extra(record: Json) -> None:
        record["approved"] = True

    assert _problems(_with_record(_cleared_id(), extra))


def test_source_register_table_schema_pattern_with_anchor_rejected() -> None:
    def anchored(record: Json) -> None:
        record["tableSchema"] = {
            "fields": [
                {"name": "code", "type": "string", "constraints": {"pattern": "^[A-Z]{2}[0-9]$"}}
            ]
        }

    assert _problems(_with_record(_cleared_id(), anchored))


def test_source_register_table_schema_unanchored_pattern_accepted() -> None:
    def plain(record: Json) -> None:
        record["tableSchema"] = {
            "fields": [
                {
                    "name": "code",
                    "type": "string",
                    "constraints": {"required": True, "pattern": "[A-Z]{2}[0-9]"},
                }
            ]
        }

    assert _problems(_with_record(_cleared_id(), plain)) == []


def test_source_register_table_schema_unknown_type_rejected() -> None:
    def unknown(record: Json) -> None:
        record["tableSchema"] = {"fields": [{"name": "code", "type": "blob"}]}

    assert _problems(_with_record(_cleared_id(), unknown))


# --- The records, against the decisions ----------------------------------------------------


def test_source_register_ids_all_records_unique() -> None:
    ids = [record["id"] for record in _register()["sources"]]
    assert len(ids) == len(set(ids))


def test_source_register_sources_expected_set_matches() -> None:
    expected = (
        CLEARED_BY_0070
        | CLEARED_WITH_OSM
        | CLEARED_BY_0061
        | CLEARED_BY_DA45
        | CLEARED_ON_CONDITION_MET
        | CLEARED_BY_DA50
        | CLEARED_BY_DA57
        | BLOCKED_BY_DA50
        | CONDITIONAL_0070
        | STILL_TO_DECIDE
        | OPEN_EXTRAS
    )
    assert set(_records()) == expected


def test_source_register_status_follows_decisions_0061_and_0070() -> None:
    records = _records()
    cleared = {i for i, r in records.items() if r["status"] == "cleared"}
    assert cleared == (
        CLEARED_BY_0070
        | CLEARED_WITH_OSM
        | CLEARED_BY_0061
        | CLEARED_BY_DA45
        | CLEARED_ON_CONDITION_MET
        | CLEARED_BY_DA50
        | CLEARED_BY_DA57
    )
    assert {i for i, r in records.items() if r["status"] == "blocked"} == BLOCKED_BY_DA50


def test_source_register_cleared_records_cite_their_decision() -> None:
    records = _records()
    for source_id in CLEARED_BY_0070 | CLEARED_WITH_OSM | CLEARED_ON_CONDITION_MET:
        assert records[source_id]["statusDecision"]["decision"] == "0070", source_id
    for source_id in CLEARED_BY_DA45:  # decided in a prompt window; no decision record
        assert records[source_id]["statusDecision"]["decision"] == "DA-45", source_id
    for source_id in CLEARED_BY_0061:
        assert records[source_id]["statusDecision"]["decision"] == "0061", source_id
    for source_id in CLEARED_BY_DA50 | BLOCKED_BY_DA50:  # prompt windows; no decision record
        decision = records[source_id]["statusDecision"]
        assert (decision["decision"], decision["register"]) == ("DA-50", "DA-50"), source_id
        assert decision["date"] == "2026-12-14", source_id
        assert "condition" not in decision, source_id
    for source_id in CLEARED_BY_DA45:
        decision = records[source_id]["statusDecision"]
        assert decision["register"] == "DA-45", source_id
        assert (
            records[source_id]["licenceEvidence"]["publisherUrl"] == "https://data.police.uk/about/"
        )
        assert (
            "Open Government Licence v3.0"
            in records[source_id]["licenceEvidence"]["quotedLicenceLine"]
        )
    for source_id in (
        CLEARED_BY_0070
        | CLEARED_WITH_OSM
        | CLEARED_BY_0061
        | CLEARED_BY_DA45
        | CLEARED_ON_CONDITION_MET
        | CLEARED_BY_DA50
        | BLOCKED_BY_DA50
    ):
        assert records[source_id]["statusDecision"]["founderWords"].strip(), source_id


def test_source_register_cleared_on_condition_records_carry_their_evidence() -> None:
    records = _records()
    for source_id in CLEARED_ON_CONDITION_MET:
        record = records[source_id]
        evidence = record["licenceEvidence"]
        assert evidence["publisherUrl"].startswith("https://www.gov.uk/"), source_id
        assert evidence["dateRead"], source_id
        assert evidence["quotedLicenceLine"].strip(), source_id
        assert record["statusDecision"]["condition"].strip(), source_id


def test_source_register_da50_cleared_records_have_licence_and_the_founders_conditions() -> None:
    records = _records()
    for source_id in CLEARED_BY_DA50:
        assert records[source_id]["licence"]["name"], source_id
        assert records[source_id]["licenceReadOn"], source_id
    # The conditions the founder set are written into the record, not only the decision.
    epc = records["epc-register"]["restrictions"]
    assert "never stored, listed or exported" in epc
    assert "building sale or rental markets" in epc
    childcare = records["ofsted-childcare-register"]
    assert "Childcare on non-domestic premises" in childcare["restrictions"]
    assert "Registered person name" in childcare["restrictions"]
    assert "Registered person URN" in childcare["restrictions"]
    surface = records["ea-surface-water"]
    assert "never shown as one home's flood risk" in surface["restrictions"]
    assert surface["attribution"] == OGL_DEFAULT_LINE
    assert records["ofsted-inspections"]["attribution"] == OGL_DEFAULT_LINE
    assert "incomplete and is not yet ready for use" in records["planning-data"]["restrictions"]
    assert "Royal Mail" in records["ons-open-geography"]["attribution"]
    assert records["os-open-names"]["attribution"].count("Contains") == 3
    boe = records["boe-bank-rate-and-mortgage-rates"]
    assert boe["restrictions"].startswith("Bank Rate only. The quoted household (mortgage) rates")
    assert "Bank Rate only; hold mortgages (Recommended)" in boe["statusDecision"]["founderWords"]
    # founderWords holds the founder's words only (no agent sentence).
    for source_id in CLEARED_BY_DA50 | BLOCKED_BY_DA50:
        words = records[source_id]["statusDecision"]["founderWords"]
        # Only the founder's quoted answers: no framing, dates or context (those go in notes).
        assert re.fullmatch(r'"[^"]+"(; "[^"]+")*', words), source_id


def test_source_register_attribution_ruling_default_only_where_a_reading_supports_it() -> None:
    # Controller ruling, 15 Dec 2026 (DA-50 row): the OGL default statement only where a reading
    # shows the publisher gives no wording; the others wait for the publisher's page.
    records = _records()
    default_line = {
        "naptan-stops",
        "dfe-schools",
        "ea-surface-water",
        "ofsted-inspections",
        "ofsted-childcare-register",
        "epc-register",
        "boe-bank-rate-and-mortgage-rates",
        "police-uk-crime",
        "police-uk-changelog",
        "indices-of-deprivation-2025",
    }
    unread = {
        "bods-timetables",
        "ons-private-rents",
        "census-2021-tenure",
        "ons-mid-year-population",
        "ea-flood-risk-postcode",
        "dfe-school-applications",
        "mhclg-council-tax",
        "dft-connectivity",
    }
    for source_id in default_line:
        assert records[source_id]["attribution"] == OGL_DEFAULT_LINE, source_id
    for source_id in unread:
        assert records[source_id]["attribution"] is None, source_id
        assert "publisher's own wording is to be read" in records[source_id]["notes"], source_id
    assert records["defra-noise-round-4"]["attribution"].startswith("© Department for Environment")


def test_source_register_places_source_urls_are_pages_a_visitor_can_open() -> None:
    # sourceUrl is shown to visitors as the citation link: a page, never a file download.
    records = _records()
    assert records["naptan-stops"]["sourceUrl"] == "https://beta-naptan.dft.gov.uk/download"
    assert (
        records["dfe-schools"]["sourceUrl"]
        == "https://get-information-schools.service.gov.uk/Downloads"
    )


def test_source_register_air_quality_is_blocked_with_the_laqm_reason() -> None:
    record = _records()["defra-air-quality"]
    assert record["status"] == "blocked"
    assert "LAQM purposes only" in record["restrictions"]
    assert "Drop air quality for the MVP" in record["statusDecision"]["founderWords"]


def test_source_register_conditional_sources_are_open_with_condition_and_no_evidence() -> None:
    records = _records()
    for source_id in CONDITIONAL_0070:
        record = records[source_id]
        assert record["status"] == "open", source_id
        assert record["statusDecision"]["decision"] == "0070", source_id
        assert record["statusDecision"]["condition"].strip(), source_id
        # Evidence is recorded later, by the agent, when it reads the publisher's own page.
        assert record["licenceEvidence"] is None, source_id


def test_source_register_still_to_decide_sources_are_open_without_decision() -> None:
    records = _records()
    for source_id in STILL_TO_DECIDE | OPEN_EXTRAS:
        assert records[source_id]["status"] == "open", source_id
        assert records[source_id]["statusDecision"] is None, source_id
        assert records[source_id]["licenceEvidence"] is None, source_id


def test_source_register_only_conditional_open_sources_carry_a_condition() -> None:
    for source_id, record in _records().items():
        decision = record["statusDecision"]
        if decision is not None and "condition" in decision:
            assert source_id in CONDITIONAL_0070 | CLEARED_ON_CONDITION_MET


def test_source_register_every_record_topic_has_a_register_record() -> None:
    topics = set(read_file(fixtures_directory() / "data" / "record-sources.json")["sources"])
    owners: dict[str, list[str]] = {}
    for source_id, record in _records().items():
        for topic in record["recordTopics"]:
            owners.setdefault(topic, []).append(source_id)
    assert set(owners) == topics
    assert {topic: ids for topic, ids in owners.items() if len(ids) != 1} == {}


def test_source_register_topic_maps_to_the_record_sources_source_key_family() -> None:
    # record-sources.json names a source key per topic (for Report a problem); the register id
    # differs (it is the licence unit), but a key's topics must sit in one record, never split.
    table = read_file(fixtures_directory() / "data" / "record-sources.json")["sources"]
    by_topic = {
        topic: source_id
        for source_id, record in _records().items()
        for topic in record["recordTopics"]
    }
    key_to_register: dict[str, set[str]] = {}
    for topic, key in table.items():
        key_to_register.setdefault(key, set()).add(by_topic[topic])
    assert [key for key, ids in key_to_register.items() if len(ids) != 1] == []


def test_source_register_cadence_follows_the_research_record() -> None:
    expected = EXPECTED_CADENCE | dict.fromkeys(UNKNOWN_RATE, "unknown")
    actual = {source_id: record["cadence"] for source_id, record in _records().items()}
    assert actual == expected


def test_source_register_allowed_age_follows_the_cadence() -> None:
    for source_id, record in _records().items():
        assert record["allowedAge"] == EXPECTED_AGE[record["cadence"]], source_id


def test_source_register_unknown_rate_notes_say_where_it_is_read() -> None:
    records = _records()
    for source_id in UNKNOWN_RATE - ADAPTER_READ:
        assert (
            "update rate to read from the publisher's page at its adapter ticket"
            in (records[source_id]["notes"])
        ), source_id
    for source_id in ADAPTER_READ:
        assert "Cadence stays unknown" in records[source_id]["notes"], source_id
        assert "adapter ticket" not in records[source_id]["notes"], source_id


def test_source_register_notes_no_longer_call_the_rates_a_proposal() -> None:
    for source_id, record in _records().items():
        assert "proposal" not in record["notes"], source_id
        assert "DA-40" in record["notes"], source_id


def test_source_register_feature_switch_is_one_per_source() -> None:
    switches = {source_id: record["featureSwitch"] for source_id, record in _records().items()}
    assert switches == {source_id: f"source:{source_id}" for source_id in switches}
    assert len(set(switches.values())) == len(switches)


def test_source_register_feature_switch_not_in_source_form_rejected() -> None:
    def share(record: Json) -> None:
        record["featureSwitch"] = "topic:flood"

    assert _problems(_with_record(_cleared_id(), share))


def test_source_register_ids_match_the_id_pattern() -> None:
    for source_id in _records():
        assert re.fullmatch(r"[a-z][a-z0-9-]{1,40}", source_id), source_id


# --- The validator covers the file ---------------------------------------------------------


def test_validate_fixtures_covers_the_source_register(tmp_path: Path) -> None:
    root = copy_fixture_folders(tmp_path / "fixtures", ("data", "schema", "reference"))
    register_file = root / "reference" / "source-register.json"
    broken = json.loads(register_file.read_text(encoding="utf-8"))
    broken["sources"][0]["status"] = "approved"
    register_file.write_text(json.dumps(broken), encoding="utf-8")
    assert mentions(validate_fixtures(root), "source-register.json")


def test_validate_fixtures_real_register_passes() -> None:
    assert validate_fixtures(fixtures_directory()) == []


BATCH_2_TABLE_SCHEMA_SOURCES = {
    "dft-connectivity",
    "indices-of-deprivation-2025",
    "mhclg-council-tax",
    "ons-affordability",
    "ons-private-rents",
}


def test_register_batch_2_sources_have_table_schemas() -> None:
    records = _records()
    for source_id in BATCH_2_TABLE_SCHEMA_SOURCES:
        schema = records[source_id]["tableSchema"]
        assert schema is not None, source_id
        names = [field["name"] for field in schema["fields"]]
        assert len(names) == len(set(names)), source_id
        # R10a: no range, list or pattern is invented; only `required` is set, on key columns.
        for field in schema["fields"]:
            assert set(field.get("constraints", {})) <= {"required"}, (source_id, field["name"])


def test_register_places_sources_carry_the_default_attribution_and_table_schemas() -> None:
    records = _records()
    for source_id in ("naptan-stops", "dfe-schools"):
        assert records[source_id]["attribution"] == OGL_DEFAULT_LINE, source_id  # DA-49
        names = [field["name"] for field in records[source_id]["tableSchema"]["fields"]]
        assert len(names) == len(set(names)), source_id
    naptan = records["naptan-stops"]
    assert (naptan["cadence"], naptan["allowedAge"], naptan["bigSource"]) == (
        "monthly",
        "P45D",
        True,
    )
    schools = {f["name"]: f for f in records["dfe-schools"]["tableSchema"]["fields"]}
    # 6B: no person-named column; nation is england or wales, empty where the file gives none.
    assert not [n for n in schools if "head" in n or "person" in n]
    assert schools["nation"]["constraints"]["enum"] == ["england", "wales"]
    quoted = records["dfe-schools"]["licenceEvidence"]["quotedLicenceLine"]
    assert "scrape or harvest the GIAS website" in quoted


def test_source_register_msoa_names_cleared_by_da57_with_the_licence_attribution() -> None:
    # Expected values are the licence's own words, as the founder pasted them on 24 Dec 2026
    # (https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/).
    record = _records()["commons-library-msoa-names"]
    assert record["status"] == "cleared"
    decision = record["statusDecision"]
    assert (decision["decision"], decision["register"], decision["date"]) == (
        "DA-57",
        "DA-57",
        "2026-12-24",
    )
    assert decision["founderWords"] == '"Clear it (Recommended)"'
    assert record["attribution"] == (
        "Contains Parliamentary information licensed under the Open Parliament Licence v3.0."
    )
    evidence = record["licenceEvidence"]
    assert evidence["publisherUrl"] == (
        "https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/"
    )
    assert evidence["dateRead"] == "2026-12-24"
    assert record["attribution"] in evidence["quotedLicenceLine"]
