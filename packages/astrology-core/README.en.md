# astrology-core-lite

One npm package. Import geometry from the root and Western techniques from subpaths. Use the js-ephemeris-lite build from this branch during development; published 1.5.0 lacks createApparentEvaluator.

## Progressions, returns and timing

```js
import { JulianTime } from 'js-ephemeris-lite/time';
import { calculateWesternChart } from 'astrology-core-lite/western';
import { calculateTransit, calculateSecondaryProgression, calculateTertiaryProgression,
  calculateSolarArc, calculateHarmonic, calculateDraconic } from 'astrology-core-lite/progressions';
import { calculateLunarReturn } from 'astrology-core-lite/returns';
import { calculateFirdaria, calculatePlanetaryHour } from 'astrology-core-lite/timing';

const natalTime = JulianTime.fromTT(2451545), targetTime = JulianTime.fromTT(2460409);
const location = { longitudeDeg: 116.4, latitudeDeg: 39.9 };
const options = { location, targets: ['sun', 'moon', 'true-node'] };
const natal = calculateWesternChart({ ...options, time: natalTime });
const input = { ...options, natalTime, targetTime };
const transit = calculateTransit(natal, { ...options, time: targetTime });
const secondary = calculateSecondaryProgression(input);
const tertiary = calculateTertiaryProgression({ ...input, mode: 'I' });
const arc = calculateSolarArc(input);
const harmonic = calculateHarmonic(natal, 12);
const draconic = calculateDraconic(natal);
const lunar = calculateLunarReturn({ ...options, natalTime, startTime: targetTime });
const periods = calculateFirdaria({ natalTime, targetTime, sect: natal.sect });
const hour = calculatePlanetaryHour({ time: targetTime, observer: location, offsetMinutes: 480 });
```

- Comparisons freeze the base by default; pass `both` or `static` as argument four. Use the same zodiac. Base placement rules apply. Exact, stationary or unknown relative motion gives null for applying.
- Secondary: one day per 365.242189 days. Tertiary I: one day per 27.32158218 days; II: one tropical month per year. Tertiary defaults to whole periods; set `continuous: true` for fractions. Houses use the progressed instant and supplied location; speeds are per ephemeris day.
- Lunar returns include the search start. Solar arc uses secondary minus natal solar longitude. Harmonics multiply longitude without generating cusps. Draconic uses true-node by default or mean-node.
- Firdaria cycles every 75 fixed TT years (yearDays); nightNodes defaults to last or can be after-mars. Nodes have no subdivisions. Planetary days start at sunrise, with 12 unequal hours per half and a fixed offset in minutes. Missing rise/set events throw.

Taiyin C++ 1.6.0: 14 house systems, including Equal MC, Vehlow, Sripati and Meridian. Unavailable polar Placidus and Koch cusps throw RangeError. Select another system explicitly.

`housePosition` interpolates longitude. `housePositionFromEcliptic` uses the tropical direction of date in degrees for the eight systems in `GEOMETRIC_HOUSE_SYSTEMS`. Koch approximation requires `allowKochApproximation: true` and reports `approximate`.

```js
import { housePositionFromEcliptic } from 'astrology-core-lite';
const placement = housePositionFromEcliptic({
  system: 'meridian', armcDeg: 123.456, latitudeDeg: 39.9167,
  trueObliquityDeg: 23.436, longitudeDeg: 41, eclipticLatitudeDeg: 5.25,
});
```

The package has no global target registry. `keplerianBody()` creates local immutable custom targets.
For elements referred to a non-J2000 equinox, pass `equinoxJdTT`. The core
rotates that three-dimensional state into its fixed mean-J2000 ecliptic frame
before apparent-position evaluation.

## Sidereal zodiac and reference planes

Built-ins include Fagan/Bradley, Lahiri, Raman, Krishnamurti, True Revati, True Pushya, True Mula, True Chitra, and Galactic Center 0 Sagittarius. Vondrák 2011 is the default precession model shared with `js-ephemeris-lite`; IAU 2006 can be selected explicitly. The five star-anchored definitions carry their minimal ICRF astrometry and do not require the optional star catalog package.

## Lunar points

Use `lunarPointState(id, jdTT)`: `mean-node`, `true-node`, `mean-descending-node`, `true-descending-node`, `mean-lilith`, `osculating-lilith`. True nodes and osculating apogee use geometric Lite lunar states. The separate DE441 fit decodes intervals on demand. Output: degrees and degrees/day.

```js
import { fittedLilithState } from 'astrology-core-lite/fitted-lilith';
const apogee = fittedLilithState(2451545);
```

The optional fit uses variable-width integers with separate steps for time, east, north and distance. Against the unquantized fit at 62,561 sample epochs, the largest additional longitude and latitude errors were 0.00154″ and 0.00128″ (rounded up). These are compression errors, not absolute accuracy relative to DE441.

```js
import { ayanamshaDegrees, siderealZodiac } from 'astrology-core-lite';

const zodiac = siderealZodiac('lahiri');
const ayanamsha = ayanamshaDegrees('lahiri', 2460409.0);
```

The default plane is the mean ecliptic of date. J2000 ecliptic, ecliptic at an epoch, and the solar-system invariable plane use full three-dimensional matrices through `siderealFrameMatrix()`; they are not scalar longitude offsets.

## astrology-core-lite/western

`housePlacement: "geometric"` selects latitude-aware placement for chart bodies. Longitude interpolation remains the default and applies to Arabic parts.

A lightweight Western astrology chart library built on `js-ephemeris-lite`. Callers explicitly select chart targets. Built-in targets cover the Sun, Moon, planets, and common lunar points.

```js
import { siderealZodiac } from 'astrology-core-lite';
import { calculateWesternChart } from 'astrology-core-lite/western';

const chart = calculateWesternChart({
  time,
  location,
  targets: ['sun', 'moon', 'mars', 'true-node'],
  zodiac: siderealZodiac('lahiri'),
});
```

Sidereal configuration comes from the shared core; this package does not carry a second precession or reference-frame implementation.

`HERMETIC_LOTS` is explicitly the seven-lot system of Paulus, ordered so its
Fortune and Spirit dependencies are available to later lots. Results carry
stable `glyphId` values for the project's hand-drawn SVG/font assets.
`ARABIC_PART_GLYPHS` also inventories existing glyphs for Basis, Exaltation,
Marriage, Father, Mother, Children, Occupation, Property, and Death. Those do
not receive guessed formulas because their formulas vary between authorities.

The optional `astrology-core-lite/hamburg` entry uses the same eight Neely orbits as [Taiyin's TKC1 catalog](https://github.com/RedSC1/taiyin-ephemeris/tree/v1.6.0/extras/hamburg-neely). These are hypothetical points, not observed bodies. Elements refer to the fixed J1900 mean ecliptic and equinox, with Gaussian mean motion derived from the semi-major axis. Geocentric apparent positions use the Lite ephemeris, not DE441. See [DATA_LICENSE.md](./DATA_LICENSE.md).

```js
import { HAMBURG_POINTS, hamburgPoint } from 'astrology-core-lite/hamburg';

const chart = calculateWesternChart({
  time,
  location,
  targets: ['sun', 'moon', hamburgPoint('poseidon')],
});
```

The main entry point also exports `essentialDignityRulers()`,
`evaluateEssentialDignity()` (domicile, exaltation, Dorothean triplicity,
Egyptian bounds, and Chaldean faces), `evaluateTraditionalPlanetCondition()`
(sect, direction, cazimi, combustion, and under the beams),
`findMutualReceptions()`, and whole-sign `annualProfection()`. For monthly
profections or a different anchor, use `profectionCycle()` with an explicit
`anchorSign` and `direction` (`forward` or `reverse`). The lower-level
`wholeSignProfection()` always reports houses relative to the natal Ascendant.

Solar returns use `findSolarReturnTime()` to solve the exact recurrence of the
natal solar longitude. `calculateSolarReturn()` then casts the relocated return
chart: changing the location changes houses, angles, and sect, but not the
return instant. `calendarOffsetMinutes` only maps the requested year to the
natal civil anniversary so births near a UTC date boundary select the correct
cycle.

`evaluateTraditionalPlanetCondition()` defaults to 17′ cazimi, 8°30′
combustion, and 17° under the beams. Callers can pass explicit
`solarThresholds`; the API validates `cazimi <= combust <= underBeams`.

`compareWesternCharts(base, overlay)` provides cross-chart aspects and overlay
placements in the base chart's houses. Transits, progressions, returns, and
relationship charts can share this layer without coupling it to one timing method.

The built-in aspect catalog is split into five `MAJOR_ASPECTS`, six commonly
used `MINOR_ASPECTS`, and twelve `HARMONIC_ASPECTS` (decile, the septile
family, the novile family, and the undecile family) with a conservative default
orb of 1°. Their identifiers map one-to-one to the existing Parhelion glyphs.
`detectAspects()` accepts an explicit definition array, so clients can enable
or tune each item without introducing global library settings.

Asteroid coefficients remain optional. Install `asteroid-ephemeris-lite` and import `astrology-core-lite/asteroids` only when needed. There is no mutable global target/provider registry; customizations use local Keplerian targets, Arabic-part definitions, and official optional adapters.
