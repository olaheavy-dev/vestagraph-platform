"""Log scrubbing details (#410) that the end-to-end tests do not reach."""

import logging
import sys
import traceback

import pytest
from vestagraph_api.log import _NoMessageTransformer, _StartupTracebackDropped


def _record(message: str) -> logging.LogRecord:
    return logging.LogRecord("uvicorn.error", logging.ERROR, __file__, 1, message, None, None)


def _filtered_while_handling(error: BaseException) -> str:
    # As in Starlette's lifespan: the traceback text is logged while the exception is handled.
    try:
        raise error
    except BaseException:
        record = _record(traceback.format_exc())
        assert _StartupTracebackDropped().filter(record)
    return record.getMessage()


def _with_note(error: BaseException, note: str) -> BaseException:
    error.add_note(note)
    return error


@pytest.mark.parametrize(
    ("error", "kind"),
    [
        (ConnectionError("postgresql://u:SECRETPW@db/app refused"), "ConnectionError"),
        (ValueError("connection failed\nSECRETPW-host"), "ValueError"),
        (_with_note(ConnectionError("refused"), "dsn: SECRETPW"), "ConnectionError"),
        (ExceptionGroup("startup", [ConnectionError("SECRETPW")]), "ExceptionGroup"),
    ],
    ids=["message", "several-lines", "note", "exception-group"],
)
def test_startup_traceback_filter_traceback_text_is_replaced_by_the_live_type(
    error: BaseException, kind: str
) -> None:
    message = _filtered_while_handling(error)

    assert message == f"Application start-up or shut-down failed ({kind})."


def test_startup_traceback_filter_chained_group_gives_the_last_type() -> None:
    try:
        try:
            raise ExceptionGroup("pool", [OSError("SECRETPW")])
        except ExceptionGroup as group:
            raise RuntimeError("SECRETPW again") from group
    except RuntimeError as error:
        message = _filtered_while_handling(error)

    assert message == "Application start-up or shut-down failed (RuntimeError)."


def test_startup_traceback_filter_traceback_text_without_an_exception_gives_no_type() -> None:
    record = _record("  + Exception Group Traceback (most recent call last):\n  | SECRETPW")

    assert _StartupTracebackDropped().filter(record)
    assert record.getMessage() == "Application start-up or shut-down failed."


def test_startup_traceback_filter_traceback_from_another_logger_gets_a_neutral_event() -> None:
    record = logging.LogRecord(
        "httpx",
        logging.WARNING,
        __file__,
        1,
        "Traceback (most recent call last):\nSECRETPW",
        None,
        None,
    )

    assert _StartupTracebackDropped().filter(record)
    assert record.getMessage() == "Traceback text dropped."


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
