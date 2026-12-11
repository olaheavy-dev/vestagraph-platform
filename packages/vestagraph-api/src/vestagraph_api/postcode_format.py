"""The complete-postcode rule (register line FE-90), as the web app applies it.

The pattern is GOV.UK's "UKPostCodeType" ("UK Post-code, corresponding to BS7666") in "Bulk data
transfer for sponsors: XML schema" (page updated 3 July 2025,
https://www.gov.uk/government/publications/bulk-data-transfer-for-sponsors-xml-schema), file
``XML_schema/BulkDataCommon-v2.1.xsd``, upper-case only because the text is upper-cased first.
The second letter of an outward code may be A to H or J to Y (not I, not Z), and GIR 0AA is allowed
on its own. This is the same rule as ``frontend/src/lib/postcode.ts``, so a postcode the landing
box accepts is never refused here. Worked cases:
``packages/fixtures/test-cases/postcode-format.json``.
"""

from __future__ import annotations

import re

_COMPLETE = re.compile(
    r"GIR 0AA|([A-Z][0-9]{1,2}|[A-Z][A-HJ-Y][0-9]{1,2}|[A-Z][0-9][A-Z]|[A-Z][A-HJ-Y][0-9]?[A-Z])"
    r" [0-9][A-Z]{2}"
)
_WHITE_SPACE = re.compile(r"\s+")
_SHORTEST, _LONGEST = 5, 7


def normalise_postcode(text: str) -> str | None:
    """Upper-case, remove all white space, put one space before the last three characters when
    5 to 7 remain. ``None`` unless the result is a complete postcode by FE-90's pattern."""
    tidy = _WHITE_SPACE.sub("", text).upper()
    if _SHORTEST <= len(tidy) <= _LONGEST:
        tidy = f"{tidy[:-3]} {tidy[-3:]}"
    return tidy if _COMPLETE.fullmatch(tidy) else None
