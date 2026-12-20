# Changelog

## 1.3.1

- Fix civil-clock to UT1 inversion in Ziwei flow stepping and reverse search boundaries.
- License project-owned code under Apache-2.0; retain all third-party data terms and attribution, including the cnlunar MIT notice and Stellarium CC BY-SA material.

## 1.3.0

- Synchronize Earth orientation, sidereal time and time-scale conversions with Taiyin. Preserve historical ΔT and adopt the new future prediction.
- Distinguish UTC civil day boundaries from UT1 astronomical day boundaries, including the first supported UTC epoch.
- Use validated nine-point apparent tracks for lunar eclipses and improve lunar rise/set bracketing.
- Correct solar eclipse map geometry and visible path widths near the horizon and at polar latitudes.
- Retain the existing accuracy tiers and six-package layout; all packages use the same release version.
