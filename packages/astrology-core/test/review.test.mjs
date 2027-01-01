import test from 'node:test';
import assert from 'node:assert/strict';
import { JulianTime } from 'js-ephemeris-lite/time';
import { arabicPart, calculateWesternChart, compareWesternCharts, keplerianBody,
  siderealZodiac } from 'astrology-core-lite/western';

const location = { latitudeDeg: 39.9167, longitudeDeg: 116.3833 };
const orbit = { id: 'test', epochJdTT: 2451545, semiMajorAxisAu: 1, eccentricity: 0.1,
  inclinationDeg: 0, ascendingNodeDeg: 0, argumentOfPeriapsisDeg: 0, meanAnomalyDeg: 0 };

test('sidereal whole signs begin at the sign containing the converted Ascendant', () => {
  const chart = calculateWesternChart({ time: JulianTime.fromUT1(2460311), location,
    targets: ['mars'], zodiac: siderealZodiac('lahiri'), houseSystem: 'whole-sign' });
  assert.equal(Math.floor(chart.houses.ascendantDeg / 30), 3);
  assert.deepEqual(chart.houses.cuspsDeg, [90,120,150,180,210,240,270,300,330,0,30,60]);
  assert.equal(chart.points[0].house, 6);
});

test('high-eccentricity positions satisfy the Kepler equation', () => {
  for (const e of [0.99, 0.999999]) {
    for (const m of [15, -15, 0.00001, 0, 180, 345, 735]) {
      const target = keplerianBody({ ...orbit, eccentricity: e, meanAnomalyDeg: m });
      const [x,y] = target.heliocentricPosition(orbit.epochJdTT);
      const E = Math.atan2(y / Math.sqrt(1 - e*e), x + e);
      const error = E - e*Math.sin(E) - m*Math.PI/180;
      assert.ok(Math.abs(Math.atan2(Math.sin(error), Math.cos(error))) < 1e-12);
    }
  }
});

test('Keplerian states use the original immutable snapshot', () => {
  const input = { ...orbit };
  const target = keplerianBody(input);
  const before = target.heliocentricState(2451545);
  Object.assign(input, { semiMajorAxisAu: 5, inclinationDeg: 45, meanAnomalyDeg: 42 });
  assert.deepEqual(target.heliocentricState(2451545), before);
  assert.equal(target.elements.semiMajorAxisAu, 1);
});

test('a day-only lot also works at night; malformed night formulas still fail', () => {
  const dayFormula = ['ascendant','moon','sun'];
  const lot = arabicPart({ id: 'lot', dayFormula });
  const chart = calculateWesternChart({ time: JulianTime.fromUT1(2460311.2), location,
    targets: ['sun','moon'], parts: [lot] });
  assert.equal(chart.sect, 'night');
  const [sun, moon] = chart.points;
  const expected = (chart.houses.ascendantDeg + moon.longitudeDeg - sun.longitudeDeg + 360) % 360;
  assert.ok(Math.abs(chart.parts[0].longitudeDeg - expected) < 1e-10);
  assert.throws(() => arabicPart({ id: 'lot', dayFormula, nightFormula: [] }), TypeError);
});

test('transit Sun separates from the stationary natal Sun', () => {
  const chart = jd => calculateWesternChart({ time: JulianTime.fromUT1(jd), location, targets: ['sun'] });
  assert.equal(compareWesternCharts(chart(2451550), chart(2451551)).crossAspects[0].applying, false);
});
