# western-astrology-lite

`housePlacement: "geometric"` selects latitude-aware placement for chart bodies. Longitude interpolation remains the default and applies to Arabic parts.

A lightweight Western astrology chart library built on `astrology-core-lite` and `js-ephemeris-lite`. Callers explicitly select chart targets. Built-in targets cover the Sun, Moon, planets, and common lunar points.

```js
import { siderealZodiac } from 'astrology-core-lite';
import { calculateWesternChart } from 'western-astrology-lite';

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

The optional `western-astrology-lite/hamburg` entry uses the same eight Neely orbits as [Taiyin's TKC1 catalog](https://github.com/RedSC1/taiyin-ephemeris/tree/v1.6.0/extras/hamburg-neely). These are hypothetical points, not observed bodies. Elements refer to the fixed J1900 mean ecliptic and equinox, with Gaussian mean motion derived from the semi-major axis. Geocentric apparent positions use the Lite ephemeris, not DE441. See [DATA_LICENSE.md](./DATA_LICENSE.md).

```js
import { HAMBURG_POINTS, hamburgPoint } from 'western-astrology-lite/hamburg';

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

Asteroid coefficients remain optional. Install `asteroid-ephemeris-lite` and import `western-astrology-lite/asteroids` only when needed. There is no mutable global target/provider registry; customizations use local Keplerian targets, Arabic-part definitions, and official optional adapters.
