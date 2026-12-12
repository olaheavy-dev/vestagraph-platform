"""The anonymous no-data counter (R8): one integer per day, source and reason, nothing else; a
finished day goes to the log once."""

from __future__ import annotations

import json
from collections.abc import Sequence
from contextlib import nullcontext
from datetime import date
from pathlib import Path
from typing import Any

from area_read_support import Conn
from area_read_topics_support import NOW, live_states, load_batch_2
from test_database_store_found import REFERENCE
from vestagraph_area_read.counter import DailyNoDataCounter
from vestagraph_area_read.database_store import DatabaseAreaStore
from vestagraph_area_read.store import Found


def test_counter_holds_no_postcode_or_area_code(loaded: Conn, tmp_path: Path) -> None:
    """A real check of a postcode whose LSOA code the deprivation edition does not hold counts one
    `unknown-code` for that source. What the counter holds (and so what would be logged) has only
    a date, a source id, a reason and a number: no postcode, no area code, no point."""
    load_batch_2(loaded, tmp_path)
    loaded.execute("UPDATE area.indices_of_deprivation_2025_e1 SET lsoa_code = 'E01999777'")
    written: list[Sequence[dict[str, Any]]] = []
    counter = DailyNoDataCounter(lambda: date(2026, 12, 1), written.append)
    store = DatabaseAreaStore(
        lambda: nullcontext(loaded),
        reference=REFERENCE,
        states=lambda: live_states(loaded),
        now=lambda: NOW,
        counter=counter,
    )
    assert isinstance(store.check("NB1 4XY"), Found)
    counter.flush(include_today=True)
    ((first, second),) = written  # crime's synthetic force is unknown too: counted as well
    assert [first, second] == [
        {"date": "2026-12-01", "source": "indices-of-deprivation-2025",
         "reason": "unknown-code", "count": 1},
        {"date": "2026-12-01", "source": "police-uk-crime", "reason": "unknown-code", "count": 1},
    ]  # fmt: skip
    text = json.dumps(written)
    for forbidden in ("NB1", "4XY", "E01999021", "E01999777", "E06999001", "E23999001", "400000"):
        assert forbidden not in text


def test_counter_day_written_to_log_once() -> None:
    today = [date(2026, 12, 1)]
    written: list[Sequence[dict[str, Any]]] = []
    counter = DailyNoDataCounter(lambda: today[0], written.append)
    counter.count("police-uk-crime", "force-missing")
    counter.count("police-uk-crime", "force-missing")
    counter.count("indices-of-deprivation-2025", "unknown-code")
    assert written == []  # the open day is not written
    today[0] = date(2026, 12, 2)
    counter.count("police-uk-crime", "force-missing")  # a later day: the finished day goes out
    assert written == [
        [
            {"date": "2026-12-01", "source": "indices-of-deprivation-2025",
             "reason": "unknown-code", "count": 1},
            {"date": "2026-12-01", "source": "police-uk-crime",
             "reason": "force-missing", "count": 2},
        ]
    ]  # fmt: skip
    counter.flush()  # nothing new is finished
    counter.count("police-uk-crime", "force-missing")
    counter.flush()
    assert len(written) == 1
    counter.flush(include_today=True)  # shutdown: the open day, once
    counter.flush(include_today=True)
    assert [e["date"] for batch in written[1:] for e in batch] == ["2026-12-02"]
    assert written[1][0]["count"] == 2
