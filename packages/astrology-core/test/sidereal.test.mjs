import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ayanamshaDegrees, referenceEpochAyanamsha, siderealFrameMatrix,
  siderealLongitudeDeg, siderealZodiac, toSiderealVector,
} from '../dist/index.js';

const angularDifference = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180);

test('historical ayanamshas retain the C++ reference-model compensation', () => {
  const expectedJ2000 = {
    'fagan-bradley': 24.736430097045,
    lahiri: 23.853222456319,
    raman: 22.406921142937,
    krishnamurti: 23.756370142937,
  };
  for (const [id, expected] of Object.entries(expectedJ2000)) {
    const actual = ayanamshaDegrees(id, 2451545, { precession: 'vondrak-2011' });
    assert.ok(angularDifference(actual, expected) < 0.01 / 3600, `${id}: ${actual}`);
  }
});

test('star-anchored ayanamshas use embedded astrometry instead of a star catalog', () => {
  const cases = [
    ['true-chitra', 23.836148044591738, 24.184279842155330],
    ['galactic-center-0-sagittarius', 26.842177847649566, 27.191297937496284],
  ];
  for (const [id, expectedJ2000, expected2024] of cases) {
    const j2000 = ayanamshaDegrees(id, 2451545, { precession: 'iau-2006' });
    const date2024 = ayanamshaDegrees(id, 2460409, { precession: 'iau-2006' });
    assert.ok(angularDifference(j2000, expectedJ2000) < 0.1 / 3600, `${id}: ${j2000}`);
    assert.ok(angularDifference(date2024, expected2024) < 0.1 / 3600, `${id}: ${date2024}`);
  }
});

test('custom reference-epoch ayanamsha is a local immutable value', () => {
  const custom = referenceEpochAyanamsha({ id: 'test', referenceJdTT: 2451545, offsetDeg: 21 });
  assert.ok(Object.isFrozen(custom));
  assert.equal(ayanamshaDegrees(custom, 2451545, { apparent: false }), 21);
  const zodiac = siderealZodiac(custom);
  assert.ok(angularDifference(siderealLongitudeDeg(100, zodiac, 2451545),
    100 - ayanamshaDegrees(custom, 2451545)) < 1e-12);
});

test('fixed and invariable planes are full orthonormal 3D rotations', () => {
  const fixed = siderealZodiac('lahiri', { referencePlane: { kind: 'j2000-ecliptic' } });
  const invariable = siderealZodiac('lahiri', {
    referencePlane: { kind: 'solar-system-invariable', referenceJdTT: 2451545 },
  });
  const fixedVector = toSiderealVector([1, 2, 3], fixed, 2460409);
  const invariableVector = toSiderealVector([1, 2, 3], invariable, 2460409);
  assert.ok(Math.abs(Math.hypot(...fixedVector) - Math.sqrt(14)) < 1e-12);
  assert.ok(Math.abs(Math.hypot(...invariableVector) - Math.sqrt(14)) < 1e-12);
  assert.ok(Math.abs(fixedVector[2] - invariableVector[2]) > 0.01);
  assert.equal(siderealFrameMatrix(fixed, 2460409).length, 3);
});
