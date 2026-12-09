# Test samples

Every file here is **synthetic**: made up for the tests, never copied from a publisher.

- `ea_flood_risk_postcode_synthetic.csv`: shaped like the Environment Agency's
  `RoFRS_PostcodesAtRisk.csv` (same header and column order). The postcodes are in the made-up
  `NB` area used by the fixtures. The tests wrap it in a ZIP, as the publisher does. The
  second row ends in `*` and the third has an empty cell on purpose.
