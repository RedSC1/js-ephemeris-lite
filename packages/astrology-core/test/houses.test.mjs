import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateHousesFromArmc, housePosition, keplerianBody } from '../dist/index.js';

const angularDifference = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180);
const closeAngle = (actual, expected, arcseconds = 0.01) =>
  assert.ok(angularDifference(actual, expected) <= arcseconds / 3600,
    `${actual} differs from ${expected}`);

test('Placidus geometry matches the C++/Swiss oracle', () => {
  const result = calculateHousesFromArmc({
    armcDeg: 123.456,
    latitudeDeg: 39.9167,
    trueObliquityDeg: 23.436,
    system: 'placidus',
  });
  const expected = [
    206.656040425304212, 234.691492433991698, 266.680535157863687,
    301.227197185053740, 334.384202778317672, 3.033100066811357,
    26.656040425304241, 54.691492433991698, 86.680535157863687,
    121.227197185053740, 154.384202778317700, 183.033100066811357,
  ];
  result.cuspsDeg.forEach((value, index) => closeAngle(value, expected[index]));
  assert.equal(result.resolvedSystem, 'placidus');
});

test('additional house systems match C++ oracles', () => {
  const expected = {
    koch: [234.936776485515, 264.540999813118, 149.525868341525, 178.068623489599],
    regiomontanus: [232.029664046312, 263.651016632266, 155.643965346680, 182.866290863818],
    campanus: [238.684892427877, 271.036150663853, 149.252902070722, 177.029840838188],
    alcabitius: [239.826121268091, 270.502069098862, 148.389454658680, 177.426355568296],
    'polich-page': [234.766436902177, 266.811479667173, 154.375721952386, 183.033117020216],
    morinus: [241.433663774475, 273.765879906050, 155.376538419478, 183.171505047157],
  };
  for (const [system, values] of Object.entries(expected)) {
    const result = calculateHousesFromArmc({ armcDeg: 123.456, latitudeDeg: 39.9167,
      trueObliquityDeg: 23.436, system });
    [result.cuspsDeg[1], result.cuspsDeg[2], result.cuspsDeg[10], result.cuspsDeg[11]]
      .forEach((value, index) => closeAngle(value, values[index]));
  }
});

test('unavailable polar houses require an explicit choice of another system', () => {
  for (const system of ['placidus', 'koch']) {
    assert.throws(() => calculateHousesFromArmc({
      armcDeg: 123.456, latitudeDeg: 70, trueObliquityDeg: 23.436, system,
    }), RangeError);
  }
  const result = calculateHousesFromArmc({
    armcDeg: 123.456, latitudeDeg: 70, trueObliquityDeg: 23.436, system: 'porphyry',
  });
  assert.equal(result.resolvedSystem, 'porphyry');
  assert.equal(result.usedFallback, false);
  assert.equal(housePosition(result, result.cuspsDeg[4]).house, 5);
});

test('custom Keplerian targets are local immutable values', () => {
  const target = keplerianBody({
    id: 'test-body', epochJdTT: 2451545, semiMajorAxisAu: 2,
    eccentricity: 0.1, inclinationDeg: 5, ascendingNodeDeg: 10,
    argumentOfPeriapsisDeg: 20, meanAnomalyDeg: 30,
  });
  assert.equal(target.kind, 'keplerian');
  assert.equal(target.heliocentricPosition(2451545).length, 3);
  assert.ok(target.heliocentricState(2451545).velocity.every(Number.isFinite));
});

test('Keplerian elements can declare a non-J2000 equinox', () => {
  const j1900 = keplerianBody({
    id: 'j1900-orbit', epochJdTT: 2415020, equinoxJdTT: 2415020,
    semiMajorAxisAu: 40.99837, eccentricity: 0.0046, inclinationDeg: 1.0833,
    ascendingNodeDeg: 129.8325, argumentOfPeriapsisDeg: 171.4333, meanAnomalyDeg: 163.7409,
  });
  const unrotated = keplerianBody({
    id: 'unrotated', epochJdTT: 2415020,
    semiMajorAxisAu: 40.99837, eccentricity: 0.0046, inclinationDeg: 1.0833,
    ascendingNodeDeg: 129.8325, argumentOfPeriapsisDeg: 171.4333, meanAnomalyDeg: 163.7409,
  });
  const a = j1900.heliocentricPosition(2451545), b = unrotated.heliocentricPosition(2451545);
  assert.ok(Math.hypot(...a.map((value, index) => value - b[index])) > 0.5);
  assert.ok(Math.abs(Math.hypot(...a) - Math.hypot(...b)) < 1e-12);
});
