"""Tests for tools/web_smoke_check.py (#86). No test touches the network: a fake answers."""

import ast
import json
from collections.abc import Mapping
from pathlib import Path

import pytest
import web_smoke_check

BASE = "http://127.0.0.1:3000"
COMMIT = "a" * 40
HOME = (
    '<html><head><link rel="stylesheet" href="/_next/static/css/app.css">'
    '<script src="/_next/static/chunks/main.js"></script></head><body>Home</body></html>'
)


def _health(commit: str | None = COMMIT, cache: str = "no-store") -> web_smoke_check.Answer:
    body = json.dumps({"status": "ok", "commit": commit}).encode()
    return (200, {"content-type": "application/json", "cache-control": cache}, body)


def _site() -> dict[str, web_smoke_check.Answer]:
    """A web image that answers every check; each test changes the answer it is about."""
    return {
        "/": (200, {"content-type": "text/html; charset=utf-8"}, HOME.encode()),
        "/_next/static/css/app.css": (200, {"content-type": "text/css"}, b"body{}"),
        "/images/01-terraced-street-800.jpg": (200, {"content-type": "image/jpeg"}, b"\xff\xd8"),
        "/health/live": _health(),
    }


def _fake(answers: Mapping[str, web_smoke_check.Answer]) -> web_smoke_check.Fetch:
    def fetch(url: str) -> web_smoke_check.Answer:
        path = url.removeprefix(BASE)
        if path not in answers:
            return (404, {"content-type": "text/html"}, b"Not found")
        return answers[path]

    return fetch


# ---- static_asset_path ----


def test_static_asset_path_link_and_script_tags_returns_first() -> None:
    assert web_smoke_check.static_asset_path(HOME) == "/_next/static/css/app.css"


def test_static_asset_path_script_tag_returns_path() -> None:
    html = '<script src="/_next/static/chunks/x.js"></script>'
    assert web_smoke_check.static_asset_path(html) == "/_next/static/chunks/x.js"


def test_static_asset_path_none_returns_none() -> None:
    assert web_smoke_check.static_asset_path("<p>No assets</p>") is None


# ---- check_site ----


def test_check_site_everything_answers_returns_empty() -> None:
    assert web_smoke_check.check_site(BASE, _fake(_site()), COMMIT) == []


def test_check_site_no_commit_given_skips_the_commit_check() -> None:
    answers = _site()
    answers["/health/live"] = _health(commit=None)
    assert web_smoke_check.check_site(BASE, _fake(answers), None) == []


def test_check_site_photo_404_reports_the_photo() -> None:
    answers = _site()
    del answers["/images/01-terraced-street-800.jpg"]
    failures = web_smoke_check.check_site(BASE, _fake(answers), COMMIT)
    assert any("/images/01-terraced-street-800.jpg" in f and "404" in f for f in failures)


def test_check_site_photo_not_an_image_reports_the_type() -> None:
    answers = _site()
    answers["/images/01-terraced-street-800.jpg"] = (200, {"content-type": "text/html"}, b"<p>")
    failures = web_smoke_check.check_site(BASE, _fake(answers), COMMIT)
    assert any("/images/01-terraced-street-800.jpg" in f and "text/html" in f for f in failures)


def test_check_site_home_not_html_reports_it() -> None:
    answers = _site()
    answers["/"] = (200, {"content-type": "application/json"}, b"{}")
    failures = web_smoke_check.check_site(BASE, _fake(answers), COMMIT)
    assert any(f.startswith("/: ") for f in failures)


def test_check_site_no_static_link_reports_it() -> None:
    answers = _site()
    answers["/"] = (200, {"content-type": "text/html"}, b"<p>Home</p>")
    failures = web_smoke_check.check_site(BASE, _fake(answers), COMMIT)
    assert any("/_next/static/" in f and "no link" in f for f in failures)


def test_check_site_static_file_404_reports_it() -> None:
    answers = _site()
    del answers["/_next/static/css/app.css"]
    failures = web_smoke_check.check_site(BASE, _fake(answers), COMMIT)
    assert any("/_next/static/css/app.css" in f and "404" in f for f in failures)


def test_check_site_health_cacheable_reports_no_store() -> None:
    answers = _site()
    answers["/health/live"] = _health(cache="public, max-age=60")
    failures = web_smoke_check.check_site(BASE, _fake(answers), COMMIT)
    assert any("/health/live" in f and "no-store" in f for f in failures)


def test_check_site_wrong_commit_reports_both_commits() -> None:
    answers = _site()
    answers["/health/live"] = _health(commit="b" * 40)
    failures = web_smoke_check.check_site(BASE, _fake(answers), COMMIT)
    assert any(COMMIT in f and "b" * 40 in f for f in failures)


def test_check_site_health_not_json_reports_it() -> None:
    answers = _site()
    answers["/health/live"] = (200, {"cache-control": "no-store"}, b"<html>")
    failures = web_smoke_check.check_site(BASE, _fake(answers), COMMIT)
    assert any(f.startswith("/health/live: ") for f in failures)


def test_check_site_page_cannot_be_read_reports_it() -> None:
    def fetch(url: str) -> web_smoke_check.Answer:
        raise OSError("connection reset")

    failures = web_smoke_check.check_site(BASE, fetch, COMMIT)
    assert any("connection reset" in f for f in failures)


# ---- main ----


def test_main_everything_answers_returns_0(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(web_smoke_check, "fetch_url", _fake(_site()))
    assert web_smoke_check.main(["--base-url", BASE, "--commit", COMMIT]) == 0
    assert "Web smoke check passed" in capsys.readouterr().out


def test_main_a_check_fails_returns_1(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    answers = _site()
    del answers["/images/01-terraced-street-800.jpg"]
    monkeypatch.setattr(web_smoke_check, "fetch_url", _fake(answers))
    assert web_smoke_check.main(["--base-url", BASE]) == 1
    assert "Web smoke check failed" in capsys.readouterr().err


def test_main_app_never_starts_returns_1(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def fetch(url: str) -> web_smoke_check.Answer:
        raise OSError("connection refused")

    monkeypatch.setattr(web_smoke_check, "fetch_url", fetch)
    assert web_smoke_check.main(["--base-url", BASE, "--start-timeout", "0"]) == 1
    assert "did not answer /health/live within 0 s" in capsys.readouterr().err


def test_web_smoke_check_source_parses_as_python_312() -> None:
    source = (Path(__file__).parents[1] / "web_smoke_check.py").read_text(encoding="utf-8")
    ast.parse(source, feature_version=(3, 12))
