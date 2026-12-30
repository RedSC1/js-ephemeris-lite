# Native core synchronization (unreleased)

The fixed Vondrák 2011 / IAU 2000B orientation pair now uses the long-term
model's own obliquity and CIO/EO transport from Taiyin C++ v1.4.0. The fixed
J2000 coefficient frame is unchanged. Historical Delta-T uses DE441 tidal
acceleration with separate source baselines and Hermite joins; the annual
interpolation before 2026 is retained. Future Delta-T uses the 2026-12-17 IERS
Bulletin A short-term forecast knots and a 200-year Hermite bridge to
a quadratic trend with periodic terms. Eclipse geometry
uses 1737.4 km for both solar and lunar eclipse limbs. Hybrid classification
uses the limiting axis intersection at actual central contacts, rather than
10-second offsets. The coefficient prefixes, event precision tiers and public
search interfaces are unchanged.

The degree-16 fast-event frame projection was regenerated using the original
256-node offline generator, with 8,193 validation dates and 16 longitudes at
three latitudes. Maximum tested angular projection error: 1.70e-11 rad (same
degree and acceptance budget). Native C++ v1.4.0 was rebuilt from public tag;
over eleven date-frame samples between JD −470455 and 5373545, historical
Delta-T agrees to rounding and JS GMST/GAST discrepancies are about 0.001 mas
or less (one sampled GMST difference slightly exceeds 0.001 mas). Global
2026-08-12 solar contacts agree within 0.011 s; four penumbral/partial/total
lunar cases agree within 0.002 s using the native semi-analytic route. These
are implementation comparisons, not observation-accuracy guarantees.

## Local experiments and lunar track validation

68 global solar eclipses, same native-to-lite physics, same solver and seeds:

| JS path | True Sun/Moon pairs | Time (ms) | Max contact difference vs direct |
| --- | ---: | ---: | ---: |
| Direct | 6226 | 855 | — |
| Existing five nodes, ±6 h | 340 | 64 | 0.017900 s |
| Nine Chebyshev nodes, ±12 h | 612 | 106 | 0.017879 s |

The Dart VM's analogous 68-result public path took median 162 ms with five
nodes and 204 ms with nine (three alternating runs; maximum difference
between variants 0.0103 s, matching classification and contact presence).
These timings are local, not stable cross-machine throughput claims. The
lite five-point path is already effective and remains the default in both.

The lunar experiment instead replaces the pair evaluator before greatest
eclipse refinement, retaining the existing five-sample cubic contact solver.
For 68 modern eclipses JS dropped from 124 to 102 ms (816 to 612 exact pairs,
0.063 ms maximum event shift); Dart median dropped from 123 to 98 ms (0.081 ms
maximum shift). Across 320 JS eclipses selected from eight distributed time
windows spanning about −5900 to +9900, it reduced 5136 to 2880 exact pairs,
1244 to 884 ms, with no classification/contact presence discrepancy and a
44.9 ms maximum event shift. The subsequent exhaustive comparison on the
full supported phase-seed range (lunations −98948 through 98947) tested
197,896 months, including 155,327 no-eclipse candidates and 3,721 months
rejected by the unchanged node filter. All 38,848 eclipses (11,302 total,
13,334 partial, 14,212 penumbral) matched in classification and contact
presence. No false positives, misses or errors occurred. Exact-pair counts
on detected events dropped from 635,667 to 349,632; summed pair/solver time
excluding the shared seed dropped from about 799 s to 600 s in the parallel
scan (24.9%; not isolated wall-clock throughput). The largest tested time
shift was 77.9 ms in the maximum at lunation 94535, in the far future. The
nine-node track is therefore the JS default for lunar eclipses only; the
existing exact diagnostic remains independent. Solar eclipse algorithms
are unchanged. The private reproducibility script is
`private/experiments/lunar-nine-full-scan.mjs`.

The native nine-point diurnal lunar bracket predictor is now adapted for
lite's semi-analytic source and daily API. It uses the original 144-step
grid to bracket and refine crossings with actual altitude evaluations.
The ordinary scan remains authoritative for high latitudes, near-tangencies,
day-boundary events, unusual atmosphere settings and unverified brackets.
Solar and other-body rise/set and all transit solvers remain unchanged.

Against the previous complete daily API (including both transits), JS and
Dart each tested 3,450 windows over approximately −5900 to +9900, spanning
all three accuracy tiers and varied horizon, limb, atmosphere and latitude
settings. Both admitted 1,962 and retained the ordinary scan for 1,488.
Times, event counts and altitude states matched exactly, with no errors.
Another 339 targeted grazing, tangent, polar and multiple-rise windows
all retained the ordinary scan and matched exactly.

| Complete 3,450-window comparison | Original | Nine-point |
| --- | ---: | ---: |
| JS altitude evaluations | 1,296,498 | 796,221 |
| JS summed evaluation time | 267.58 s | 163.39 s |
| Dart altitude evaluations | 1,296,503 | 796,232 |
| Dart AOT summed evaluation time | 296.34 s | 179.53 s |

These are summed per-window times from parallel comparisons, not isolated
wall-clock benchmarks. The accepted subset used about one third of the
original evaluation time. The tests sample the supported interval rather
than exhaustively enumerating every day and observer. The private comparison
driver is `private/experiments/moon-rise-full-scan.mjs`.

## Solar eclipse path width

`pathWidthKm` now intersects the swept visible umbral/antumbral path with
the geodetic normal to the center-line track at greatest eclipse, rather
than measuring the instantaneous footprint. The existing five-node
Sun/Moon provider, contact solver, eclipse classification and maximum
time are unchanged. The width solver evaluates internal disk clearance
and the geometric solar horizon over time using WGS84 observers; its
distance/bearing convention matches the C++ route table.

The 2026-08-12 event changed from 282.267 km to 299.347 km (Taiyin v1.4.0:
299.342 km; original PMO test: 300.3 km). Of 51 comparisons against C++
with matching semi-analytic source and mean lunar radius, 40 returned a
finite native width. Their RMS difference fell from 106.47 km to 2.83 km.
For the 13 finite cases with solar altitude below 15°, RMS fell from
181.50 km to 4.69 km. Eleven extremely low-altitude native route widths
were NaN; they are not counted as successful native comparisons. The
largest remaining finite difference is 12.30 km; native direct
topocentric disk margins confirm the new edges in the worst cases
(within 0.2 km on either side), rather than matching the route's
approximation. Future edge locations were aligned for the existing
different Delta-T conventions before this check.

An independent 256-interval time grid with golden-section maximization
and spatial bisection checked 230 central eclipses (including 30
low-altitude cases and ancient/future windows); maximum width difference
was 0.54 m. The 51 public-result comparisons leave all non-width outputs
unchanged. JS/Dart AOT width agreement is within 0.11 m for those cases.
Median of five alternating local public-query runs:

| 51 central eclipse queries | Before | After |
| --- | ---: | ---: |
| JS | 174 ms | 300 ms |
| Dart AOT | 262 ms | 475 ms |

The additional work computes a different, physically meaningful width;
these local timings are not cross-machine throughput guarantees.

No numerical file reader, new satellite tables, SSB model or native fallback
machinery has been added. The lite heliocentric apparent-position chain is
not a wholesale replacement by the native barycentric pipeline.
