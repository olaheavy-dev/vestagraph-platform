"""Which database objects Alembic's autogenerate looks at.

Each source's edition tables (`area.<source>_e<n>`) and `_current` views are made by the
pipeline at run time, not by migrations, so autogenerate must never propose to drop them.
"""

import re
from collections.abc import Mapping
from typing import Any

_EDITION_OR_VIEW = re.compile(r"_e\d+$|_current$")


def include_name(name: str | None, type_: str, parent_names: Mapping[Any, Any]) -> bool:
    if type_ == "schema":
        return name == "area"
    if type_ == "table":
        return name is not None and not _EDITION_OR_VIEW.search(name)
    return True
