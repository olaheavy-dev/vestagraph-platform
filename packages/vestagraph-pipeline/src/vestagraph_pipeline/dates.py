"""One fixed table of English month names (issue #549).

The adapters read dates the publishers write in English ("18 November 2026", `/18november2026/`).
`calendar.month_name` follows the process locale if anything calls `setlocale`, so it must not
be used for this. Keys are full lower-case names; callers lower-case the text they look up.
"""

from collections.abc import Mapping

MONTHS: Mapping[str, int] = {
    "january": 1,
    "february": 2,
    "march": 3,
    "april": 4,
    "may": 5,
    "june": 6,
    "july": 7,
    "august": 8,
    "september": 9,
    "october": 10,
    "november": 11,
    "december": 12,
}
