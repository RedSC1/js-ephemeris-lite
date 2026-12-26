# Asteroids and centaurs

[中文](./README.md)

`asteroid-ephemeris-lite` is the optional minor-body ephemeris package for `js-ephemeris-lite`. It provides heliocentric and geocentric geometric positions for nine minor bodies in fixed mean-J2000 ecliptic axes. The functions return three-dimensional AU vectors for general geometric use; the models are not longitude-only or astrology-specific.

**1.4.0** — Pack nine minor bodies individually with mixed quantization. Named functions allow tree shaking; the dynamic API remains available. Results may differ slightly from previous versions.

## Installation

```sh
npm install js-ephemeris-lite asteroid-ephemeris-lite
```

## Usage

For a fixed set of bodies, import named functions so an ESM bundler can omit unused tables.

```js
import { erosHeliocentricPosition, chironGeocentricPosition } from 'asteroid-ephemeris-lite';

const eros = erosHeliocentricPosition(2451545);
const chiron = chironGeocentricPosition(2451545, 'mid');
```

Each prefix below supports both `HeliocentricPosition(jdTT)` and `GeocentricPosition(jdTT, accuracy?)`: `ceres`, `pallas`, `juno`, `vesta`, `eros`, `lilith1181`, `chiron`, `pholus`, `nessus`.

Use the original dynamic API for runtime selection. It retains all nine tables, but each is decoded only on first use and shared with the named functions. Tree shaking reduces bundled code, not the npm download.

```js
import {
  ASTEROID,
  asteroidGeocentricPosition,
  asteroidHeliocentricPosition,
} from 'asteroid-ephemeris-lite';

const jdTT = 2451545;
const ceresFromSun = asteroidHeliocentricPosition(ASTEROID.CERES, jdTT);
const chironFromEarth = asteroidGeocentricPosition(ASTEROID.CHIRON, jdTT, 'accurate');
```

The module includes Ceres, Pallas, Juno, Vesta, Eros, asteroid 1181 Lilith, Chiron, Pholus, and Nessus. `LILITH_1181` means asteroid 1181, not a lunar-apogee “Black Moon Lilith” point.

## Time, axes, and corrections

- Input is a finite `JD(TT)` in astronomical years -3000 through 3000.
- Output uses fixed mean-J2000 ecliptic and equinox axes, in AU.
- The heliocentric function is Sun-centered. The geocentric function subtracts the Earth model selected by `accuracy`.
- Positions are geometric. They do not include light time, aberration, gravitational deflection, precession-nutation, or topocentric parallax.
- Offline source samples use TDB. The millisecond-scale periodic TT–TDB difference is negligible relative to these lite-model budgets.

A quintic boundary correction keeps adjacent fitted segments position-continuous. The public module does not currently expose asteroid velocity and makes no analytic-velocity accuracy claim.

## Models and accuracy

Six moderate-eccentricity objects use segmented Poisson models of osculating elements. The three centaurs use adaptive Cartesian Chebyshev segments selected by three-dimensional position error rather than direction error alone.

The first six bodies use element-specific quantization with finer secular terms; the centaurs use a 32 km coordinate coefficient step. This step is not a bound on position error. Segment boundaries and frequencies are unchanged.

The following heliocentric results (1,207,800 samples across all nine bodies, including additional points near boundaries and in shorter JPL intervals; official and extended references described below) are observations, not strict all-time bounds. `ASTEROID_MODEL_INFO.positionErrorBudgetKm` publishes the more conservative regression limits.

| Body | 3D position RMS | Maximum 3D position | Maximum direction error |
| --- | ---: | ---: | ---: |
| Ceres | 14,772 km | 59,372 km | 32.090″ |
| Pallas | 25,481 km | 164,307 km | 129.428″ |
| Juno | 46,987 km | 252,740 km | 172.564″ |
| Vesta | 13,321 km | 40,466 km | 24.223″ |
| Eros | 20,578 km | 102,249 km | 123.671″ |
| 1181 Lilith | 7,380 km | 45,166 km | 27.886″ |
| Chiron | 613 km | 4,496 km | 0.520″ |
| Pholus | 612 km | 5,039 km | 0.592″ |
| Nessus | 537 km | 1,370 km | 0.108″ |

These models are intended for approximate positions, visualization, and candidate-event screening in size-constrained applications. Use an appropriate JPL SPK or another validated numerical ephemeris for measurement reduction, occultation prediction, spacecraft navigation, or work that requires kilometre-level guarantees.

## Sources and long-range limits

- Ceres, Pallas, Juno, and Vesta use JPL `sb441-n16` samples over the module's complete interval.
- Eros uses JPL `sb441-n373s` from approximately 1550 through 2650; dates outside that interval come from the project's continuous offline numerical integration.
- 1181 Lilith, Chiron, Pholus, and Nessus use JPL Horizons SPKs from approximately 1799 through 2101; dates outside that interval use the same offline data pipeline's numerical extensions.

The latter extensions are not direct JPL ephemerides. Their uncertainty depends on the initial orbit, perturbation model, and chaotic amplification around close encounters, and normally grows away from the official source interval.

The asteroid coefficients are not part of the `js-ephemeris-lite` core package. Projects download them only when they install this optional package.
