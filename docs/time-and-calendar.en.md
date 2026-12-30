# Time and calendar API

`js-ephemeris-lite` separates a physical instant from the clock used to display
or interpret it:

- `JulianTime` stores `jdUT1`, `jdTT`, `jdUTC`, and the applied ΔT value. It has no timezone.
- `ZonedTime` is a validated civil clock with an explicit fixed UTC offset.
- `CivilDateTime` is a set of date/time fields without an offset. Chart packages
  use it for the resolved civil, mean-solar, or apparent-solar clock.

The runtime includes the historical UTC frequency adjustments for 1960–1971
and the IERS leap-second steps from 1972 onward. It uses
`TT = UTC + (TAI-UTC) + 32.184 s` and estimates UT1 as `TT - Delta T`.
Dates before 1960 retain the long-range `UTC ≈ UT1` fallback. Daily EOP products
such as `finals2000A` are not bundled, so this is not a sub-millisecond DUT1 service.

Use `JulianTime.fromUTC(jdUTC)` for an explicit UTC Julian Day. The lower-level
`utcToTt`, `utcToUt1`, `ttToUtc`, `ut1ToUtc`, and `taiMinusUtcSeconds` helpers are
also exported. Bare numeric inputs to `JulianTime` and observation APIs remain
JD(UT1). JavaScript `Date` cannot represent the special `23:59:60` leap-second
label, but ordinary UTC instants and the offset steps around it are handled.

The 1962–2025 Delta-T knots are derived from the January 1 values of the IERS
20 C04 daily UT1-UTC series. Only annual knots are packaged, not the complete
C04 file, so `utcToUt1()` remains a compact estimate rather than a daily EOP
service.

The bundled table is current through **IERS Bulletin C 72 (July 2026)** and
expires on 2027-06-28. Until it is updated, conversions retain the last known
`TAI-UTC = 37 s`; future leap seconds cannot be predicted. Inspect
`LEAP_SECOND_INFO` for the packaged table revision.

## Fixed-offset conversion

```js
import { ZonedTime } from 'js-ephemeris-lite';

const beijing = new ZonedTime({
  year: 2026, month: 8, day: 1, hour: 12,
  offsetMinutes: 480,
});

const utc = beijing.toUtc();
const tokyo = beijing.toZonedTime(540);
```

Both methods preserve the physical instant. Fixed offsets do not apply daylight
saving rules. Use an external timezone database when historical or regional DST
rules are required.

`JulianTime.toZonedTime(offsetMinutes)` performs the same display conversion from
a timezone-free instant. A `ZonedTime` can be converted directly; the longer
`clock.toJulianTime().toZonedTime(offset)` chain is no longer necessary.

## Chart clocks and Four Pillars

`normalizeChartTime(value)` validates and freezes a timezone-free chart clock.
`normalizeChartVirtualTime()` remains a deprecated alias.

```js
import { calculateFourPillars } from 'js-ephemeris-lite';

const instant = beijing.toJulianTime();
const chartTime = {
  year: 2026, month: 8, day: 1,
  hour: 12, minute: 0, second: 0,
};
const pillars = calculateFourPillars(instant, chartTime, {
  utcOffsetMinutes: 480,
});
```

The instant determines astronomical boundaries. `chartTime` determines the day
and hour clock fields after any civil, mean-solar, or apparent-solar conversion.
Higher-level Bazi and Ziwei packages perform that conversion and retain the
options used to construct the chart.

## Calendar options

Fixed-offset lunar calendar days normally start at local midnight in UTC plus
the offset. The first local midnight at or after nominal UTC JD
`utcBoundaryEndJd` switches permanently to UT1 plus the same offset.
A very late cutoff can extend the last UTC day across several UT1 days.
The affected lunar month can have fewer than 29 civil dates; use the returned month length.
The default (2792177.992973713) is precomputed from the built-in model's
first future one-hour crossing. Use positive infinity to keep UTC.
Choosing once per midnight prevents the date from moving backwards. In event
tables, `assignedCivilDayNumber` follows the calendar; `localCivilDayNumber`
still follows the clock. General time conversions, mean-solar boundaries and
historical assignments are unchanged.

`CalendarOptions` controls historical/astronomical calendar mode, civil-day
boundary, fixed offset or meridian, and the `fast`, `mid`, or `accurate` solar
term/new-moon solver. Historical calendar mode changes date assignment; it does
not replace the physical astronomical event time.
Fixed-offset calendar days use UTC plus the clock offset; mean-solar-meridian
days use UT1 plus the longitude offset. Numeric instant inputs still denote
UT1, and historical calendar assignments remain unchanged.

When converting a lunar day and then constructing a chart, use the same options
for both operations. Mixing offsets or calendar modes is supported for explicit
comparisons but can disagree near day, leap-month, solar-term, and historical
reform boundaries.
