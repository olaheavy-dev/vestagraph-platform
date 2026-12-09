# Test samples

Every file here is **synthetic**: made up for the tests, never copied from a publisher.

- `ea_flood_risk_postcode_synthetic.csv`: shaped like the Environment Agency's
  `RoFRS_PostcodesAtRisk.csv` (same header and column order). The postcodes are in the made-up
  `NB` area used by the fixtures. The tests wrap it in a ZIP, as the publisher does. The
  second row ends in `*` and the third has an empty cell on purpose.
- `police_uk_crime_synthetic_alpha.csv`, `..._beta.csv` and `..._older.csv`: shaped like the street files of data.police.uk (same 12-column header). The forces (`nb-alpha`, `nb-beta`), crime ids, street names and points are made up. The tests put them in a ZIP with the publisher's layout (`<month>/<month>-<force>-street.csv`); `older` is an earlier month, which must not be read. The third alpha row has no location on purpose.
