"""Log scrubbing details (#410) that the end-to-end tests do not reach."""

import logging
import sys

from vestagraph_api.log import _NoMessageTransformer, _StartupTracebackDropped


def _record(message: str) -> logging.LogRecord:
    return logging.LogRecord("uvicorn.error", logging.ERROR, __file__, 1, message, None, None)


def test_startup_traceback_filter_traceback_text_is_replaced_by_its_type() -> None:
    record = _record(
        "Traceback (most recent call last):\n  File 'x.py', line 1, in f\n"
        "ConnectionError: postgresql://user:SECRETPW@db/app refused"
    )

    assert _StartupTracebackDropped().filter(record)
    assert record.getMessage() == "Application start-up or shut-down failed (ConnectionError)."


def test_startup_traceback_filter_an_unreadable_last_line_gives_no_type() -> None:
    record = _record("Traceback (most recent call last):\n  File 'x.py', line 1, in f\n")

    assert _StartupTracebackDropped().filter(record)
    assert record.getMessage() == "Application start-up or shut-down failed."


def test_startup_traceback_filter_other_messages_are_unchanged() -> None:
    record = _record("Application startup failed. Exiting.")

    assert _StartupTracebackDropped().filter(record)
    assert record.getMessage() == "Application startup failed. Exiting."


def test_no_message_transformer_frames_carry_no_exception_keys() -> None:
    try:
        raise ValueError("SECRETPW")
    except ValueError:
        stacks = _NoMessageTransformer()(sys.exc_info())

    assert stacks[0]["exc_value"] == ""
    for frame in stacks[0]["frames"]:
        assert "exc_value" not in frame
        assert "exc_notes" not in frame
