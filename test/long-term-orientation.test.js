import test from 'node:test';
import assert from 'node:assert/strict';
import { iau2000bNutation } from '../src/coordinates.js';
import { greenwichMeanSiderealTimeRadians as gmst, greenwichApparentSiderealTimeRadians as gast } from '../src/solar-core.js';

// Taiyin 1.4.0 native Vondrak/IAU2000B, UT1 = TT for the rotation test.
const rows = [
  [-470455,.42241705486251041,3.8573231867678537,3.857262159861325],
  [1000000,.41749748310106233,3.6572863225867942,3.65733784055988],
  [1721423.5,.41355300938261297,1.7153387885383433,1.7154174582999842],
  [2451545,.4090926006054314,4.8949612937405176,4.894899324223184],
  [2460409.25,.40903749258938277,1.8759722785593616,1.8759485419975843],
  [3912515,.40061278371808007,4.9268808668712705,4.9268552008342983],
  [5373545,.39544753492652168,6.0078467912796185,6.0078689501115656],
];
test('Vondrak obliquity and model-consistent sidereal time agree with native C++', () => {
  for (const [jd,eps,m,g] of [...rows,...rows.slice().reverse()]) {
    const n=iau2000bNutation(jd);
    assert.ok(Math.abs(n.meanObliquity-eps)<2e-15);
    assert.ok(Math.abs(gmst(jd,jd)-m)<1e-11);
    assert.ok(Math.abs(gast(jd,jd,n)-g)<1e-11);
  }
});
