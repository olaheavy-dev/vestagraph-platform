# Test samples

Every file here is **synthetic**: made up for the tests, never copied from a publisher.

- `ea_flood_risk_postcode_synthetic.csv`: shaped like the Environment Agency's
  `RoFRS_PostcodesAtRisk.csv` (same header and column order). The postcodes are in the made-up
  `NB` area used by the fixtures. The tests wrap it in a ZIP, as the publisher does. The
  second row ends in `*` and the third has an empty cell on purpose.
- `police_uk_crime_synthetic_alpha.csv`, `..._beta.csv` and `..._older.csv`: shaped like the street files of data.police.uk (same 12-column header). The forces (`nb-alpha`, `nb-beta`), crime ids, street names and points are made up. The tests put them in a ZIP with the publisher's layout (`<month>/<month>-<force>-street.csv`); `older` is an earlier month, which must not be read. The third alpha row has no location on purpose.

## Samples built in code

The B2-8 tests (IoD 2025, council tax, ONS affordability, ONS private rents, DfT connectivity) commit no publisher file. Each test builds its own tiny synthetic workbook or CSV in code, in a temporary folder:

- `tests/sheet_support.py` writes small `.xlsx` and `.ods` files from rows of text and numbers (`write_xlsx`, `write_ods`). The council tax, ONS affordability and ONS private rents tests use it.
- `tests/test_sources_dft_connectivity.py` has its own helpers (`write_book`, `make_ods`) that write the multi-sheet `.ods` the connectivity adapter reads.
- `tests/test_sources_iod_2025.py` has `make_row` and `write_csv`, which write the IoD 2025 CSV.
- `tests/test_sources_dfe_schools.py` has `make_row`, `sample_rows` and `write_csv`, which write a cp1252 GIAS establishment CSV with made-up URNs (900001 onwards), school names and person-column values.

The sheet names, headers and cover wording in them follow what each adapter's module docstring records from the publisher's file; the values are made up.

## Police changelog samples

- `police_uk_changelog_synthetic_good.html` and `police_uk_changelog_synthetic_forces.json`: shaped like the page https://data.police.uk/changelog/ (a menu list, a "Known Issues" heading, then one heading per month with a list of `<force name>: <entry>` items) and the forces list https://data.police.uk/api/forces (`id` and `name`). The forces, names and entries are made up; the other pages the tests need are built from this one in code. The module docstring of `sources/police_uk_changelog.py` records what the real page looks like.
