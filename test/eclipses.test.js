import test from 'node:test';
import assert from 'node:assert/strict';
import * as api from '../src/eclipses.js';
import { JulianTime } from '../src/time.js';
import { solveSolarPolynomial } from '../src/eclipse-solar.js';
import { solveSolar, axisIntersection } from '../src/eclipse-geometry.js';
import { coneDiscriminantFast } from '../src/eclipse-cone.js';
import { solveLunar } from '../src/eclipse-lunar.js';
const tt = x => JulianTime.fromTT(2451545 + x);
test('eclipse subpath exposes modern APIs without legacy calculators', () => {
  for (const name of ['ecFast', 'ysPL', 'rsGS', 'rsPL'])
    assert.equal(name in api, false);
  assert.equal(typeof api.getSolarEclipseDetails, 'function');
});
test('grazing solar eclipses survive geometric classification', () => {
  for (const near of [-343287.6017978299, 385970.0547769653, -23737.277315980806]) {
    const e = api.getSolarEclipseDetails(tt(near));
    assert.equal(e.kind, 'partial');
    assert.ok(e.magnitude > 0 && e.magnitude < .01);
    assert.ok(e.contacts.partialBegin.time.jdTT < e.contacts.partialEnd.time.jdTT);
  }
  // Old almanac radius yielded a spurious grazing event; Taiyin's mean
  // radius calculation also returns no eclipse for this lunation.
  assert.equal(api.getSolarEclipseDetails(tt(-178123.22420314816)), null);
  assert.equal(api.getSolarEclipseDetails(tt(5054.03)).kind, 'hybrid');
});
test('mean-radius global contacts match Taiyin 1.4.0 semi-analytic native oracles', () => {
  const solar = api.getSolarEclipseDetails(JulianTime.fromTT(2461264.5));
  const c = solar.contacts;
  const actual = [c.partialBegin.time, c.centralBegin.time, solar.maximum, c.centralEnd.time, c.partialEnd.time];
  const expected = [2461265.149599595461,2461265.209216894582,2461265.241038399749,2461265.273168432992,2461265.332725420594];
  actual.forEach((t,i) => assert.ok(Math.abs(t.jdTT-expected[i])*86400 < .05));
  const cases = [
    [2459891.95,'total',[2459891.834619801491,2459891.882013783790,2459891.928805386648,2459891.958584294654,2459891.988349018153,2459892.035129913129,2459892.082629989833]],
    [2460069.2,'penumbral',[2460070.134255845565,null,null,2460070.225115498528,null,null,2460070.315906347707]],
    [2460246.35,'partial',[2460246.250783144031,2460246.316413739230,null,2460246.343899822328,null,2460246.371357201133,2460246.437076820061]],
    [2460926.26,'total',[2460926.144516090397,2460926.186068659183,2460926.230220015161,2460926.259009696078,2460926.287811320275,2460926.331971978303,2460926.373442249373]],
  ];
  const names = ['penumbralBegin','partialBegin','totalBegin','maximum','totalEnd','partialEnd','penumbralEnd'];
  for (const [jd,kind,contacts] of cases) {
    const e=api.getLunarEclipseDetails(JulianTime.fromTT(jd));
    assert.equal(e.kind,kind);
    contacts.forEach((v,i)=>{
      const t=e.contacts[names[i]];
      if(v===null) assert.equal(t,null);
      else assert.ok(Math.abs(t.jdTT-v)*86400 < .05);
    });
  }
});
test('global circumstances remain physically consistent for total, annular and hybrid eclipses', () => {
  for (const [near, kind, lon, lat, width, duration] of [
    [8509, 'hybrid', 125.77, -9.60, 54, 83],
    [8687, 'annular', -83.11, 11.37, 182, 309],
    [8864, 'total', -104.15, 25.29, 202, 274],
  ]) {
    const e = api.getSolarEclipseDetails(tt(near));
    assert.equal(e.kind, kind);
    assert.ok(Math.abs(e.maximumLocation.longitudeDeg - lon) < .05);
    assert.ok(Math.abs(e.maximumLocation.latitudeDeg - lat) < .05);
    assert.ok(Math.abs(e.pathWidthKm - width) < 5);
    assert.ok(Math.abs(e.centralDurationSeconds - duration) < 3);
    const local = api.getLocalSolarEclipse(tt(near), e.maximumLocation);
    assert.equal(local.visible, true);
    assert.equal(local.kind, kind === 'hybrid' ? 'total' : kind);
    const c = local.contacts;
    assert.ok(c.partialBegin.jdTT < c.centralBegin.jdTT);
    assert.ok(c.centralBegin.jdTT < c.maximum.jdTT && c.maximum.jdTT < c.centralEnd.jdTT);
    assert.ok(c.centralEnd.jdTT < c.partialEnd.jdTT);
    assert.ok(Math.abs((c.centralEnd.jdTT - c.centralBegin.jdTT) * 86400 - e.centralDurationSeconds) < .01);
  }
});
test('swept core path width matches native route width, including low solar altitudes', () => {
  // Taiyin C++ v1.4.0, semi-analytic route, mean lunar radius. The low
  // altitude cases include the native closed-path horizon refinement.
  for (const [jd, expected, tolerance] of [
    [2461265.241038399749, 299.34157379, .03],
    [2446707.296005783603, 31.24043210, .03],
    [2446382.091283923015, 722.76535020, .05],
    [2463687.251804860774, 833.34480806, .05],
  ]) {
    const e = api.getSolarEclipseDetails(JulianTime.fromTT(jd));
    assert.ok(Math.abs(e.pathWidthKm - expected) < tolerance, `${jd}: ${e.pathWidthKm}`);
  }
  // Original independent PMO control, now testing the full swept path.
  assert.ok(Math.abs(api.getSolarEclipseDetails(tt(9719.5)).pathWidthKm - 300.3) < 5);
  // At 1.46° and 2.92° solar altitude the native route width is NaN.
  // Independent dense time-grid + spatial bisection, with native
  // topocentric geometry checked just inside and outside the edges.
  for (const [jd, expected] of [
    [2519322.443244146, 934.82334978],
    [2452790.673176718, 1223.40988260],
  ]) {
    const e = api.getSolarEclipseDetails(JulianTime.fromTT(jd));
    assert.ok(Math.abs(e.pathWidthKm - expected) < .02, `${jd}: ${e.pathWidthKm}`);
  }
});
test('noncentral eclipses have no inverted central contact interval', () => {
  for (const near of [5231.76, -11748.26]) {
    const e = api.getSolarEclipseDetails(tt(near));
    assert.ok(['annular', 'total'].includes(e.kind));
    assert.equal(e.contacts.centralBegin, null);
    assert.equal(e.contacts.centralEnd, null);
    assert.equal(e.centralDurationSeconds, 0);
    assert.equal(e.pathWidthKm, 0);
  }
});
test('five-point solar interpolation preserves direct-geometry contact roots', () => {
  for (const k of [-80000, -11700, -804, 283, 300, 600, 42000, 90000]) {
    const p = solveSolarPolynomial(k);
    if (!p)
      continue;
    const direct = solveSolar(k, { seedTime: p.conjunction, cone: coneDiscriminantFast,
      greatestSteps: [.0625, 1 / 1440, .25 / 1440, .0625 / 1440] });
    assert.equal(p.kind, direct.kind);
    assert.ok(Math.abs(p.maximum - direct.maximum) * 86400 < .1);
    for (const [name, time] of Object.entries(p.contacts)) {
      if (time === null) {
        assert.equal(direct.contacts[name], null);
        continue;
      }
      assert.ok(Math.abs(time - direct.contacts[name]) * 86400 < .1, `${k} ${name}`);
      const e = p.at(time), fn = t => {
        const a = p.at(t);
        return name.startsWith('central') ? axisIntersection(a).disc : coneDiscriminantFast(a, a.l1);
      };
      const slope = (fn(time + 1 / 86400) - fn(time - 1 / 86400)) / 2;
      assert.ok(Math.abs(fn(time) / slope) < .05, `${name} equation residual in seconds`);
    }
  }
});
test('lunar cubic contacts agree with direct 3-D shadow roots', () => {
  let count = 0;
  for (let k = 270; k < 305; k++) {
    const e = solveLunar(k);
    if (!e)
      continue;
    const direct = solveLunar(k, { directContacts: true });
    count++;
    assert.equal(e.kind, direct.kind);
    for (const [key, value] of Object.entries(e.contacts)) {
      if (value === null)
        assert.equal(direct.contacts[key], null);
      else
        assert.ok(Math.abs(value - direct.contacts[key]) * 86400 < .03, key);
    }
  }
  assert.ok(count >= 4);
});
test('nine-node lunar track keeps classification and exact-reference maximum at remote worst cases', () => {
  // Worst ancient/future maximum shifts found by the exhaustive -98948..98947
  // candidate-month comparison. Neighbouring null events are checked too.
  for (const k of [-94946, -94945, -94944, 94534, 94535, 94536, 283, 284]) {
    const fitted = solveLunar(k), exact = solveLunar(k, { directContacts: true });
    assert.equal(fitted?.kind ?? null, exact?.kind ?? null, `k=${k}`);
    if (!fitted) continue;
    assert.equal(fitted.counts.exactPairs, 9, `k=${k}`);
    assert.ok(Math.abs(fitted.maximum - exact.maximum) * 86400 < .1, `k=${k} maximum`);
    for (const key of Object.keys(fitted.contacts)) {
      assert.equal(fitted.contacts[key] === null, exact.contacts[key] === null, `k=${k} ${key}`);
    }
  }
});
test('local solar visibility handles sunset and hidden eclipses', () => {
  const sunset = api.getLocalSolarEclipse(tt(8509), { longitudeDeg: -175, latitudeDeg: -35 });
  assert.equal(sunset.visible, true);
  assert.equal(sunset.horizonClipped, 'sunset');
  assert.ok(sunset.contacts.partialBegin);
  assert.equal(sunset.contacts.partialEnd, null);
  const hidden = api.getLocalSolarEclipse(tt(8864), { longitudeDeg: 116.4, latitudeDeg: 39.9 });
  assert.equal(hidden.visible, false);
  assert.equal(hidden.kind, 'none');
  assert.ok(Object.values(hidden.contacts).every(v => v === null));
});
test('search boundaries and independent results are preserved', () => {
  const first = api.getSolarEclipseDetails(tt(8864));
  const second = api.getSolarEclipseDetails(tt(8687));
  assert.notEqual(first.contacts, second.contacts);
  assert.equal(first.kind, 'total');
  assert.equal(api.searchSolarEclipses(first.maximum, JulianTime.fromTT(first.maximum.jdTT + 1)).length, 1);
  assert.equal(api.searchSolarEclipses(JulianTime.fromTT(first.maximum.jdTT - 1), first.maximum).length, 0);
});
