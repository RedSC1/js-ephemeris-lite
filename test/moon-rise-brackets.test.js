import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyHorizontalPosition, bodyRiseSetForDay } from '../src/body-visibility.js';
import { tryDailyMoonCrossings } from '../src/moon-rise-brackets.js';
import { hybridAtmosphericRefraction } from '../src/solar-visibility.js';
import { searchCrossings } from '../src/event-search.js';
import { AU_KM } from '../src/sun-moon-ephemeris.js';

const DEG = Math.PI / 180, RAD = 1 / DEG;
const observer = { latitudeDeg: 39.9, longitudeDeg: 116.4, heightMeters: 40, pressureMbar: 1013.25, temperatureCelsius: 15 };
const fields = ['rises', 'sets', 'upperTransits', 'lowerTransits'];

test('nine-point lunar predictor finds real grid brackets without a dense scan', () => {
  const cache = new Map(), start = 2460409.5;
  const at = t => {
    if (!cache.has(t)) cache.set(t, bodyHorizontalPosition('moon', t, observer));
    return cache.get(t);
  };
  const radius = p => Math.asin(1737.5 / AU_KM / p.distanceAu);
  const altitude = t => {
    const p = at(t), a = p.geometricAltitudeDeg + radius(p) * RAD;
    return a + hybridAtmosphericRefraction(a * DEG, observer) * RAD;
  };
  const r = tryDailyMoonCrossings(start, 0, 1, observer, true, at, altitude, radius, hybridAtmosphericRefraction, searchCrossings);
  assert.ok(r);
  assert.equal(r.rises.length, 1);
  assert.equal(r.sets.length, 1);
  assert.ok(cache.size < 100);
  for (const t of [...r.rises, ...r.sets]) assert.ok(Math.abs(altitude(t)) < 1e-4);
});

test('public lunar daily events retain pre-optimization roots, transits and grazing states', () => {
  // Independent frozen outputs from the ordinary path; the two future
  // epochs were recomputed with the updated Delta T prediction.
  const cases = [
    [2460409.5, observer, {}, 'crosses', [[2460410.4318908495], [2460409.9822681653], [2460409.6923671914], [2460410.210746154]]],
    [625295, {latitudeDeg:-30,longitudeDeg:-73}, {limb:'lower',refraction:false}, 'crosses', [[625295.1069222393],[625295.6911163565],[625295.4017368406],[625295.9196909715]]],
    [5008295, {latitudeDeg:60,longitudeDeg:170}, {limb:'center',horizonDegrees:1.8,refraction:true,apparent:{accuracy:'fast'}}, 'crosses', [[5008295.958307395],[5008295.372515047],[5008295.141902395],[5008295.658259447]]],
    [2461212,{latitudeDeg:-80,longitudeDeg:0},{},'crosses',[[2461212.059473114,2461212.989814947],[2461212.4071985385],[2461212.213153824],[2461212.728477533]]],
    [2460344.5,{latitudeDeg:-65,longitudeDeg:0},{limb:'lower',refraction:false,horizonDegrees:-.943528},'tangent',[[],[],[2460344.786999516],[2460345.305482921]]],
    [2460344.5,{latitudeDeg:-65,longitudeDeg:0},{limb:'lower',refraction:false,horizonDegrees:-.9435174914586638},'crosses',[[2460345.3019170277],[2460345.301601014],[2460344.786999516],[2460345.305482921]]],
  ];
  for (const [jd, site, options, state, expected] of cases) {
    const result=bodyRiseSetForDay('moon',jd,site,options);
    assert.equal(result.altitudeState,state);
    fields.forEach((f,i)=>{
      assert.equal(result[f].length,expected[i].length,`${jd} ${f}`);
      result[f].forEach((t,j)=>assert.ok(Math.abs(t.jdUT1-expected[i][j])*86400<.001,`${jd} ${f}`));
    });
  }
  const cutoff=bodyRiseSetForDay('moon',2460409.5,observer,{limb:'center',refraction:true,horizonDegrees:-.8});
  assert.equal(cutoff.altitudeState,'not-found');
  assert.equal(cutoff.rises.length+cutoff.sets.length,0);
  assert.equal(cutoff.upperTransits.length+cutoff.lowerTransits.length,2);
});
