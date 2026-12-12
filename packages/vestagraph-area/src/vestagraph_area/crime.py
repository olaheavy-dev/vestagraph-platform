"""Crime counts by category, and the share of a force's crimes published with no location.

The caller selects the crimes whose points are ``within()`` the crime search limit and refuses a
crime with zeroed co-ordinates; this module only counts. Counts leave out a category with none
(rule 7): no crimes give an empty list, and the caller then writes ``no-record-in-source``, never a
zero count. The unlocated share (DA-42) is an exact ``Fraction``; no ``float`` is made.
"""

from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass
from fractions import Fraction

from vestagraph_area.distance import METRES_PER_MILE
from vestagraph_area.grid import GridPoint
from vestagraph_area.records import InvalidAreaDataError

# police.uk's published categories (https://data.police.uk/api/crime-categories) without its
# "all-crime" total, in the order of crimeValue.counts.category in area.schema.json.
CRIME_CATEGORIES: tuple[str, ...] = (
    "anti-social-behaviour",
    "bicycle-theft",
    "burglary",
    "criminal-damage-arson",
    "drugs",
    "other-theft",
    "possession-of-weapons",
    "public-order",
    "robbery",
    "shoplifting",
    "theft-from-the-person",
    "vehicle-crime",
    "violent-crime",
    "other-crime",
)

# The crime search: 1 mile from the postcode's point (the design's crime limit; the record's level
# says radius 1609.344 m). Whether a crime or a postcode point is inside is decided with within().
CRIME_SEARCH_LIMIT_METRES = METRES_PER_MILE

# DA-42: the note shows when a force's unlocated share is 1% or more.
UNLOCATED_NOTE_THRESHOLD = Fraction(1, 100)


@dataclass(frozen=True, slots=True)
class CrimePoint:
    """One published crime: its category and its grid point."""

    category: str
    point: GridPoint


@dataclass(frozen=True, slots=True)
class CategoryCount:
    """How many crimes of one category; never 0."""

    category: str
    count: int


def crime_counts(crimes: Sequence[CrimePoint]) -> list[CategoryCount]:
    """Count the crimes by category, in ``CRIME_CATEGORIES`` order, leaving out empty ones."""
    counted = Counter(crime.category for crime in crimes)
    unknown = sorted(set(counted) - set(CRIME_CATEGORIES))
    if unknown:
        message = f"not a published crime category: {', '.join(unknown)}"
        raise InvalidAreaDataError(message)
    return [
        CategoryCount(category=category, count=counted[category])
        for category in CRIME_CATEGORIES
        if counted[category] > 0
    ]


def unlocated_share(located: int, unlocated: int) -> Fraction | None:
    """The share of a force's crimes for the month published with no location.

    ``None`` when the force supplied no crimes at all (not known, never zero).
    """
    if located < 0 or unlocated < 0:
        message = f"a crime count cannot be negative: {located}, {unlocated}"
        raise ValueError(message)
    total = located + unlocated
    if total == 0:
        return None
    return Fraction(unlocated, total)


def shows_unlocated_note(share: Fraction | None) -> bool:
    """Whether the crime topic adds the note that the count may be lower than the real figure."""
    return share is not None and share >= UNLOCATED_NOTE_THRESHOLD
