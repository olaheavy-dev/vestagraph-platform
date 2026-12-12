"""The shared HTTPS download helper (issue #540).

Every test replaces `urllib.request.urlopen`, so nothing touches the network.
"""

from __future__ import annotations

import http.client
import io
import urllib.error
import urllib.request
from email.message import Message
from pathlib import Path

import pytest
from vestagraph_pipeline import download
from vestagraph_pipeline.download import FetchNotFound, download_https, fetch_text
from vestagraph_pipeline.run import FetchError

URL = "https://example.invalid/secret-path/file.zip"


class Response(io.BytesIO):
    """Stands in for `urlopen`'s response: the body and the address it finally came from."""

    def __init__(self, body: bytes, url: str = URL) -> None:
        super().__init__(body)
        self.url = url

    def geturl(self) -> str:
        return self.url

    def __enter__(self) -> Response:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()


class _RealResponse(http.client.HTTPResponse):
    """A real `http.client.HTTPResponse` read from bytes, with the `geturl` urllib adds."""

    def __init__(self, head_length: int | None, body: bytes) -> None:
        length = b"" if head_length is None else b"Content-Length: %d\r\n" % head_length
        raw = b"HTTP/1.1 200 OK\r\n" + length + b"\r\n" + body

        class _Socket:
            def makefile(self, *_: object, **__: object) -> io.BytesIO:
                return io.BytesIO(raw)

        super().__init__(_Socket())  # type: ignore[arg-type]
        self.begin()

    def geturl(self) -> str:
        return URL


def serve(monkeypatch: pytest.MonkeyPatch, response: object) -> None:
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: response)


def raise_from_urlopen(monkeypatch: pytest.MonkeyPatch, error: BaseException) -> None:
    def fail(*_: object, **__: object) -> None:
        raise error

    monkeypatch.setattr(urllib.request, "urlopen", fail)


def http_error(code: int) -> urllib.error.HTTPError:
    return urllib.error.HTTPError(URL, code, "message", Message(), None)


def run_download(dest: Path, *, max_bytes: int = 1024) -> None:
    download_https(URL, dest, max_bytes=max_bytes, timeout=5)


# -- download_https -----------------------------------------------------------------------------


def test_download_https_writes_the_response_to_the_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    serve(monkeypatch, Response(b"zip bytes"))
    dest = tmp_path / "raw"
    run_download(dest)
    assert dest.read_bytes() == b"zip bytes"


def test_download_https_non_https_address_fails_before_any_request(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def never(*_: object, **__: object) -> None:
        raise AssertionError("no request may be made")

    monkeypatch.setattr(urllib.request, "urlopen", never)
    with pytest.raises(FetchError) as raised:
        download_https(
            "http://example.invalid/secret-path", tmp_path / "raw", max_bytes=10, timeout=5
        )
    assert "example.invalid" not in str(raised.value)


def test_download_https_any_url_error_is_fetch_error_without_the_address(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raise_from_urlopen(monkeypatch, urllib.error.URLError(URL))
    with pytest.raises(FetchError) as raised:
        run_download(tmp_path / "raw")
    assert "example.invalid" not in str(raised.value)


def test_download_https_cut_short_while_reading_is_fetch_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    class CutShort(Response):
        def read(self, size: int | None = -1) -> bytes:
            raise http.client.IncompleteRead(b"", 10)

    serve(monkeypatch, CutShort(b"x"))
    with pytest.raises(FetchError):
        run_download(tmp_path / "raw")


def test_download_https_exactly_at_the_cap_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    serve(monkeypatch, Response(b"x" * 100))
    run_download(tmp_path / "raw", max_bytes=100)
    assert (tmp_path / "raw").stat().st_size == 100


def test_download_https_http_exception_is_fetch_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raise_from_urlopen(monkeypatch, http.client.IncompleteRead(b"x"))
    with pytest.raises(FetchError):
        run_download(tmp_path / "raw")


def test_download_https_os_error_is_fetch_error_without_the_address(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raise_from_urlopen(monkeypatch, TimeoutError(URL))
    with pytest.raises(FetchError) as raised:
        run_download(tmp_path / "raw")
    assert "example.invalid" not in str(raised.value)


def test_download_https_value_error_is_fetch_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raise_from_urlopen(monkeypatch, ValueError(URL))
    with pytest.raises(FetchError) as raised:
        run_download(tmp_path / "raw")
    assert "example.invalid" not in str(raised.value)


def test_download_https_larger_than_allowed_fails(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # 9 bytes against a limit of 4: refused once the running total passes the limit.
    serve(monkeypatch, Response(b"zip bytes"))
    with pytest.raises(FetchError) as raised:
        run_download(tmp_path / "raw", max_bytes=4)
    assert "larger" in str(raised.value)


def test_download_https_redirect_off_https_fails(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    serve(monkeypatch, Response(b"zip bytes", url="http://example.invalid/secret-path"))
    dest = tmp_path / "raw"
    with pytest.raises(FetchError) as raised:
        run_download(dest)
    assert "example.invalid" not in str(raised.value)
    assert dest.read_bytes() == b""


def test_download_https_closed_early_without_incomplete_read_is_fetch_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Real HTTPResponse: 10 bytes sent, 20 declared; read() ends cleanly, no IncompleteRead.
    serve(monkeypatch, _RealResponse(20, b"0123456789"))
    with pytest.raises(FetchError) as raised:
        run_download(tmp_path / "raw")
    assert "example.invalid" not in str(raised.value)


def test_download_https_matching_declared_length_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    serve(monkeypatch, _RealResponse(10, b"0123456789"))
    run_download(tmp_path / "raw")
    assert (tmp_path / "raw").read_bytes() == b"0123456789"


def test_download_https_without_declared_length_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    serve(monkeypatch, _RealResponse(None, b"0123456789"))
    run_download(tmp_path / "raw")
    assert (tmp_path / "raw").read_bytes() == b"0123456789"


def test_download_https_404_raises_fetch_not_found(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raise_from_urlopen(monkeypatch, http_error(404))
    with pytest.raises(FetchNotFound) as raised:
        run_download(tmp_path / "raw")
    assert "example.invalid" not in str(raised.value)


def test_download_https_other_http_error_is_plain_fetch_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raise_from_urlopen(monkeypatch, http_error(500))
    with pytest.raises(FetchError) as raised:
        run_download(tmp_path / "raw")
    assert not isinstance(raised.value, FetchNotFound)


def test_fetch_not_found_is_a_fetch_error() -> None:
    assert issubclass(FetchNotFound, FetchError)
    assert download.FetchNotFound is FetchNotFound


# -- fetch_text ---------------------------------------------------------------------------------


def run_text(*, max_bytes: int = 1024) -> str:
    return fetch_text(URL, max_bytes=max_bytes, timeout=5)


def test_fetch_text_returns_the_utf8_body(monkeypatch: pytest.MonkeyPatch) -> None:
    serve(monkeypatch, Response("café £5".encode()))
    assert run_text() == "café £5"


def test_fetch_text_over_cap_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    serve(monkeypatch, Response(b"0123456789"))
    with pytest.raises(FetchError) as raised:
        run_text(max_bytes=4)
    assert "larger" in str(raised.value)


def test_fetch_text_invalid_utf8_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    serve(monkeypatch, Response(b"\xff\xfe\xfa"))
    with pytest.raises(FetchError) as raised:
        run_text()
    assert "example.invalid" not in str(raised.value)


def test_fetch_text_non_https_address_fails() -> None:
    with pytest.raises(FetchError):
        fetch_text("http://example.invalid/x", max_bytes=10, timeout=5)


def test_fetch_text_redirect_off_https_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    serve(monkeypatch, Response(b"hello", url="http://example.invalid/secret-path"))
    with pytest.raises(FetchError) as raised:
        run_text()
    assert "example.invalid" not in str(raised.value)


def test_fetch_text_url_error_is_fetch_error_without_the_address(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    raise_from_urlopen(monkeypatch, urllib.error.URLError(URL))
    with pytest.raises(FetchError) as raised:
        run_text()
    assert "example.invalid" not in str(raised.value)


def test_fetch_text_404_raises_fetch_not_found(monkeypatch: pytest.MonkeyPatch) -> None:
    raise_from_urlopen(monkeypatch, http_error(404))
    with pytest.raises(FetchNotFound):
        run_text()


def test_fetch_text_other_http_error_is_plain_fetch_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    raise_from_urlopen(monkeypatch, http_error(503))
    with pytest.raises(FetchError) as raised:
        run_text()
    assert not isinstance(raised.value, FetchNotFound)
