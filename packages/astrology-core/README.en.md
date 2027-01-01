# astrology-core-lite

Shared mathematical foundations for astrological systems. It provides house geometry, sidereal zodiacs and ayanamshas, lunar points, and local Keplerian target descriptors without embedding Western, Qizheng Siyu, or Jyotish rules.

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
