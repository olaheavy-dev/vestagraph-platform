"""Whether a place search reaches into Wales or Scotland (AREA-32, AREA-35).

The read path selects live Welsh and Scottish postcode points inside a box around the postcode's
point; the box only narrows the rows read, and this module decides with ``within()``. A postcode
point is a centre, not a boundary, so a search that reaches over the border where there is no
postcode point is not flagged (a stated limit, About the data).
"""

from collections.abc import Iterable
from fractions import Fraction

from vestagraph_area.grid import GridPoint, within


def crosses_border(
    point: GridPoint, other_nation_points: Iterable[GridPoint], limit: Fraction
) -> bool:
    """True when any other nation's postcode point is at or inside ``limit`` of ``point``."""
    return any(within(point, other, limit) for other in other_nation_points)
