"""Which OpenStreetMap tags make a place, and what to call it (batch 7, task 7J).

Every place gets exactly one subtype: the first rule in `SUBTYPE_RULES` that matches wins, so a
`shop=supermarket` is a `supermarket` and never also a `shop`. Childcare is not extracted (founder,
batch 7 design). Nothing here reads `religion` or `denomination`: a place of worship keeps a name
and a position only.

Where the tag values come from (OpenStreetMap wiki, read for the key and value pages named here):
- `shop=supermarket`: https://wiki.openstreetmap.org/wiki/Tag:shop=supermarket
- everyday shops, `EVERYDAY_SHOPS` below: `shop=convenience`
  (https://wiki.openstreetmap.org/wiki/Tag:shop=convenience), `shop=bakery`, `shop=butcher` and
  `shop=greengrocer`; the key page is https://wiki.openstreetmap.org/wiki/Key:shop
- `leisure=park`: https://wiki.openstreetmap.org/wiki/Tag:leisure=park
- `amenity=pharmacy`, `doctors`, `hospital`, `clinic`, `dentist`, `police` and `place_of_worship`:
  https://wiki.openstreetmap.org/wiki/Key:amenity
"""

from collections.abc import Callable
from typing import Literal, Protocol

NameSource = Literal["name", "brand", "operator", "official_name", "label"]


class TagList(Protocol):
    """What the rules need from a tag list: `osmium.osm.TagList` and a plain dict both fit."""

    def get(self, key: str, /) -> str | None: ...


# Cited above. The founder sees this list in the pull request and can add values.
EVERYDAY_SHOPS = frozenset({"convenience", "bakery", "butcher", "greengrocer"})


_NAME_SOURCES: tuple[NameSource, ...] = ("name", "brand", "operator", "official_name")


def _is(key: str, value: str) -> Callable[[TagList], bool]:
    return lambda tags: tags.get(key) == value


def _is_everyday_shop(tags: TagList) -> bool:
    return tags.get("shop") in EVERYDAY_SHOPS


SUBTYPE_RULES: tuple[tuple[str, Callable[[TagList], bool]], ...] = (
    ("supermarket", _is("shop", "supermarket")),
    ("shop", _is_everyday_shop),
    ("park", _is("leisure", "park")),
    ("pharmacy", _is("amenity", "pharmacy")),
    ("gp-surgery", _is("amenity", "doctors")),
    ("hospital", _is("amenity", "hospital")),
    ("clinic", _is("amenity", "clinic")),
    ("dentist", _is("amenity", "dentist")),
    ("police-station", _is("amenity", "police")),
    ("place-of-worship", _is("amenity", "place_of_worship")),
)

# The plain label used when a place has no name at all ("<label> (no name recorded)").
# Wording goes to the founder's copy review.
SUBTYPE_LABELS: dict[str, str] = {
    "supermarket": "Supermarket",
    "shop": "Shop",
    "park": "Park",
    "pharmacy": "Pharmacy",
    "gp-surgery": "GP surgery",
    "hospital": "Hospital",
    "clinic": "Clinic",
    "dentist": "Dentist",
    "police-station": "Police station",
    "place-of-worship": "Place of worship",
}


def subtype_of(tags: TagList) -> str | None:
    """The subtype of the first matching rule, or None when the tags make no place we keep."""
    for subtype, matches in SUBTYPE_RULES:
        if matches(tags):
            return subtype
    return None


def display_name(tags: TagList, subtype: str) -> tuple[str, NameSource]:
    """`name`, else `brand`, else `operator`, else `official_name`, else a plain label.

    Founder, batch 7: "Brand, then a plain label (Recommended)". A place is never refused for
    having no name (rule 7: missing data is stated, not hidden).
    """
    for source in _NAME_SOURCES:
        value = (tags.get(source) or "").strip()
        if value:
            return value, source
    return f"{SUBTYPE_LABELS[subtype]} (no name recorded)", "label"
