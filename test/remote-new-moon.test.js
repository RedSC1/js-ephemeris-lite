import test from 'node:test';
import assert from 'node:assert/strict';
import { solveNewMoon } from '../src/calendar-events.js';
import { apparentBodyPosition } from '../src/sun-moon-apparent.js';

test('accurate new moon in March 9900 is smooth across adjacent TT values', () => {
  const root = solveNewMoon(5337044, { accuracy: 'accurate', toleranceSeconds: 0.001 });
  const step = 2 ** -30; // One binary64 JD step here, about 80 microseconds.
  const angle = jd => (apparentBodyPosition('moon', jd).longitudeDeg
    - apparentBodyPosition('sun', jd).longitudeDeg) * Math.PI / 180;
  const samples = Array.from({ length: 65 }, (_, i) => angle(root.jdTT + (i - 32) * step));
  // Same lunation as Taiyin C++ 3e8e223; Lite uses compact coefficients.
  assert.ok(Math.abs(root.jdUT1 - 5337041.238567125) * 86400 < 0.01);
  assert.ok(samples[0] < 0 && samples[64] > 0);
  for (let i = 1; i < samples.length; i++) {
    const delta = samples[i] - samples[i - 1];
    assert.ok(delta > 0 && delta < 5e-10);
  }
});
