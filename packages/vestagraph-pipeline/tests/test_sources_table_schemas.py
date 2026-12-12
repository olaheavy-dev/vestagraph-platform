"""Each batch 2 adapter's columns against its register record's Table Schema (batch 3, R10a).

The pipeline's checks fail an edition whose record has no Table Schema, so each batch 2 source
needs one. The expected Table Schema type of each column is worked out here from the database type
the adapter declares (`COLUMN_TYPES`): `numeric` is a Table Schema `number`, `integer` is
`integer`, and a column with no declared type is text, so `string`.
"""

from pathlib import Path
from types import ModuleType

import pytest
from vestagraph_pipeline.register import load_register
from vestagraph_pipeline.sources import (
    dft_connectivity,
    iod_2025,
    mhclg_council_tax,
    ons_affordability,
    ons_private_rents,
)

REGISTER = Path(__file__).parents[2] / "fixtures" / "reference" / "source-register.json"
TABLE_SCHEMA_TYPE = {"numeric": "number", "integer": "integer"}

# The key columns the read path looks a row up by.
REQUIRED = {
    "dft-connectivity": {"lsoa21_code"},
    "indices-of-deprivation-2025": {"lsoa_code"},
    "mhclg-council-tax": {"ons_code"},
    "ons-affordability": {"local_authority_code", "year"},
    "ons-private-rents": {"area_code", "time_period"},
}
MODULES: dict[str, ModuleType] = {
    "dft-connectivity": dft_connectivity,
    "indices-of-deprivation-2025": iod_2025,
    "mhclg-council-tax": mhclg_council_tax,
    "ons-affordability": ons_affordability,
    "ons-private-rents": ons_private_rents,
}


def _columns(module: ModuleType) -> list[str]:
    return [c if isinstance(c, str) else c[1] for c in module.COLUMNS]


@pytest.mark.parametrize("source_id", sorted(MODULES))
def test_register_table_schema_fields_are_adapter_columns(source_id: str) -> None:
    module = MODULES[source_id]
    assert source_id == module.SOURCE_ID
    record = load_register(REGISTER)[source_id]
    assert record.fields is not None
    assert [f.name for f in record.fields] == _columns(module)
    for field in record.fields:
        declared = module.COLUMN_TYPES.get(field.name, "")
        assert field.type == TABLE_SCHEMA_TYPE.get(declared, "string")
        assert field.required == (field.name in REQUIRED[source_id])
        assert (field.enum, field.minimum, field.maximum, field.pattern) == (None,) * 4
    assert set(module.INDEX_COLUMNS) <= set(_columns(module))
