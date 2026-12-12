"""The interface every area store answers: one typed postcode in, one answer out.

The answers are plain frozen dataclasses so this package needs no web framework; the API turns them
into its response models. A store never logs or echoes the typed postcode (decision 0014).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal, Protocol


@dataclass(frozen=True, slots=True)
class NotFound:
    """The postcode is not in the data. It carries no facts at all (rule 7)."""


@dataclass(frozen=True, slots=True)
class NotCovered:
    nation: Literal["wales", "scotland", "northern-ireland", "crown-dependency"]
    # Named only for a Crown dependency, from the postcode list's country code (FE-109).
    place: Literal["channel-islands", "isle-of-man"] | None = None


@dataclass(frozen=True, slots=True)
class Retired:
    retired_on: str  # "YYYY-MM"


@dataclass(frozen=True, slots=True)
class NoLocation:
    pass


@dataclass(frozen=True, slots=True)
class Found:
    """A found answer. `place`, `sources`, `result` and `records` are the contract's JSON shapes."""

    postcode: str
    place: dict[str, Any]
    sources: list[dict[str, Any]]
    result: dict[str, Any]
    records: list[dict[str, Any]]


AreaAnswer = NotFound | NotCovered | Retired | NoLocation | Found


class AreaStore(Protocol):
    def check(self, typed: str) -> AreaAnswer:
        """The answer for a typed postcode that has passed FE-90's format rule."""
        ...
