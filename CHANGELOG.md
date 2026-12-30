# Changelog

## 1.5.0

- After the last forecast point in December 2027, ΔT now transitions over
  200 years to a quadratic trend with periodic terms. Future TT–UT1 conversions
  and event times can change. Historical data and tidal corrections are unchanged.
- Fixed-offset Chinese calendars switch once to UT1 at the first local
  midnight on or after a fixed UTC cutoff. Set `utcBoundaryEndJd` to
  a UTC Julian date or positive infinity to keep UTC. Calendar conversions
  accept the actual length of a shortened transition month.
- Preserve fractional-day precision in Earth and Moon longitudes near the
  March 9900 new moon. Compensated summation of Earth longitude powers
  reduces platform-dependent differences in apparent lunar rates.
- Use the tangent point at both ends of a central solar eclipse to prevent
  ground coordinates from jumping with the final rounding of contact times.

## 1.4.1

- Compare lunar calendar events against local midnight in TT so a positive leap second stays on the correct day.
- For fixed-offset lunar calendar dates only, use UT1 plus the same offset when predicted |UT1 − UTC| exceeds one hour at midnight. General UTC conversions, mean-solar boundaries and historical assignments are unchanged.
- Keep the clock date and calendar assignment separate in annual solar-term and lunar-phase tables.

## 1.4.0

- star-catalog-lite ships only lossless TSP1 gzip data. Node and browser loaders restore TSC1. Direct asset change: catalog.tsc1 is no longer exported and LITE_STAR_CATALOG_URL points to compressed data. Use loadLiteStarCatalogBytes() for raw TSC1.
- Mark unused BaZi rule and Shen Sha constants as removable for named imports. Calculation APIs are unchanged.

- Lazily index Traditional Chinese phrases and catalogs in huangli-lite. Allow bundlers to drop unused almanac tables and Ziwei rules for named imports.

- Pack asteroid elements and centaur coordinates per body. Add tree-shakable named heliocentric and geocentric functions alongside the existing dynamic API.

- Tree-shake unused planetary tables for named heliocentric helpers and root sidereal time / sky constants. Delta-code frequency indices without changing quantized values.
- Pack historical calendar corrections as ternary strings and encode the lunar and near-epoch Pluto integer tables losslessly.
- Preserve Chinese era exports at both the root and `js-ephemeris-lite/chinese-era` while allowing unused era tables to be tree-shaken.
- Decode compact per-body planetary coefficients and reconstruct lunar phases at module initialization. Preserve the three accuracy tiers and term order; numerical results need not be bit-identical.
- Store historical era boundaries losslessly as day numbers and durations where possible.

## 1.3.1

- Fix civil-clock to UT1 inversion in Ziwei flow stepping and reverse search boundaries.
- License project-owned code under Apache-2.0; retain all third-party data terms and attribution, including the cnlunar MIT notice and Stellarium CC BY-SA material.

## 1.3.0

- Synchronize Earth orientation, sidereal time and time-scale conversions with Taiyin. Preserve historical ΔT and adopt the new future prediction.
- Distinguish UTC civil day boundaries from UT1 astronomical day boundaries, including the first supported UTC epoch.
- Use validated nine-point apparent tracks for lunar eclipses and improve lunar rise/set bracketing.
- Correct solar eclipse map geometry and visible path widths near the horizon and at polar latitudes.
- Retain the existing accuracy tiers and six-package layout; all packages use the same release version.
