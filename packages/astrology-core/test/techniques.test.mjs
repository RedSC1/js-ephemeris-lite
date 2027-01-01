import assert from 'node:assert/strict';
import test from 'node:test';
import { JulianTime } from 'js-ephemeris-lite/time';
import { calculateWesternChart, compareWesternCharts, detectAspects, siderealZodiac } from 'astrology-core-lite/western';
import {
  calculateSecondaryProgression, calculateTertiaryProgression, calculateTransit,
  calculateHarmonic, calculateDraconic, calculateSolarArc,
} from 'astrology-core-lite/progressions';
import { findLunarReturnTime, calculateLunarReturn } from 'astrology-core-lite/returns';
import { calculateFirdaria, calculatePlanetaryHour } from 'astrology-core-lite/timing';

const natalTime = JulianTime.fromTT(2451545);
const after = days => JulianTime.fromTT(natalTime.jdTT + days);
const location = { longitudeDeg: 116.4, latitudeDeg: 39.9 };
const input = { location, targets: ['sun', 'moon', 'true-node'], time: natalTime };
const close = (a,b,eps = 1e-8) => assert.ok(Math.abs(a-b) < eps, a + ' vs ' + b);

test('instantaneous applying state handles near exact, retrograde, wrap, and stationary pairs', () => {
  const result = (lon, speed) => detectAspects([
    { id:'a', longitudeDeg:0, longitudeSpeedDegPerDay:0 },
    { id:'b', longitudeDeg:lon, longitudeSpeedDegPerDay:speed },
  ])[0].applying;
  assert.equal(result(89.999,1), true);
  assert.equal(result(90.001,-1), true);
  assert.equal(result(359.999,1), true);
  assert.equal(result(180.001,1), false);
  assert.equal(result(90,1), null);
  assert.equal(result(89,0), null);
});

test('transits hold natal positions fixed; geometric overlays use the natal frame', () => {
  const chart = calculateWesternChart({ ...input, housePlacement:'geometric', houseSystem:'meridian' });
  const override = (lon, speed) => ({ ...chart, points: [{
    ...chart.points[0], longitudeDeg:lon, longitudeSpeedDegPerDay:speed,
  }] });
  const a = override(0,2), b = override(89,1);
  assert.equal(compareWesternCharts(a,b).crossAspects[0].applying,true);
  assert.equal(compareWesternCharts(a,b,undefined,'both').crossAspects[0].applying,false);
  assert.equal(compareWesternCharts(a,b,undefined,'static').crossAspects[0].applying,null);
  const transit = calculateTransit(chart,input);
  close(transit.comparison.overlayPlacements[1].houseFraction, chart.points[1].houseFraction);
  assert.throws(() => calculateTransit(chart,{...input,zodiac:siderealZodiac()}), RangeError);
});

test('secondary, tertiary I/II and continuous progression clocks', () => {
  const p = { ...input, natalTime, targetTime:after(365.242189 * 2) };
  close(calculateSecondaryProgression(p).time.jdTT, after(2).jdTT);
  close(calculateTertiaryProgression(p).time.jdTT,after(26).jdTT);
  close(calculateTertiaryProgression({...p,mode:'II'}).time.jdTT,after(2*27.32158218).jdTT);
  for (const side of [-1,1]) {
    const edge = { ...p, mode:'II', targetTime:after(365.242189*2+side/86400) };
    close(calculateTertiaryProgression(edge).time.jdTT,after((side<0?1:2)*27.32158218).jdTT);
  }
  close(calculateTertiaryProgression({...p,continuous:true}).time.jdTT,
    after(365.242189*2/27.32158218).jdTT);
  close(calculateTertiaryProgression({...p,targetTime:after(27.32158218)}).time.jdTT,after(1).jdTT);
});

test('lunar return is inclusive, location-independent and respects the reference plane', () => {
  for (const zodiac of ['tropical',siderealZodiac('lahiri')]) {
    const p = { ...input, natalTime, startTime:natalTime, zodiac };
    close(findLunarReturnTime(p).time.jdTT,natalTime.jdTT);
    const first = calculateLunarReturn({ ...p, startTime:after(1) });
    assert.ok(first.time.jdTT > after(26).jdTT && first.time.jdTT < after(29).jdTT);
    assert.ok(first.errorArcSeconds < 0.001);
    close(first.chart.points[1].longitudeDeg,first.returnLongitudeDeg);
    const relocated = calculateLunarReturn({...p,startTime:after(1),location:{...location,longitudeDeg:0}});
    close(first.time.jdTT,relocated.time.jdTT);
  }
});

test('solar arc directs the natal Sun to the progressed Sun; harmonics and draconic wrap', () => {
  const p = { ...input,natalTime,targetTime:after(3652) };
  const arc = calculateSolarArc(p), chart = calculateWesternChart(input);
  close(arc.points[0].longitudeDeg,calculateSecondaryProgression(p).chart.points[0].longitudeDeg);
  close(arc.cuspsDeg[0],(chart.houses.cuspsDeg[0]+arc.arcDeg)%360);
  close(calculateHarmonic(chart,12).points[0].longitudeDeg,chart.points[0].longitudeDeg*12%360);
  assert.throws(()=>calculateHarmonic(chart,0),RangeError);
  close(calculateDraconic(chart).points[2].longitudeDeg,0);
});

test('Firdaria: subperiod boundaries, node variants, and next cycle', () => {
  const period = (years,sect='day',nightNodes='last') => calculateFirdaria({
    natalTime,targetTime:after(years*365.242189),sect,nightNodes,
  });
  assert.equal(period(0).major.lord,'sun');
  assert.equal(period(10/7).minor.lord,'venus');
  assert.equal(period(10).major.lord,'venus');
  assert.equal(period(70).minor,null);
  assert.equal(period(75).major.lord,'sun');
  assert.equal(period(0,'night').major.lord,'moon');
  assert.equal(period(39,'night','after-mars').major.lord,'north-node');
  assert.equal(period(39,'night').major.lord,'sun');
  assert.throws(()=>period(-1),RangeError);
});

test('planetary hours: Sunday sunrise, unequal halves, pre-dawn and polar failure', () => {
  const at = time => calculatePlanetaryHour({ time, observer:location, offsetMinutes:480 });
  const day = at(JulianTime.fromDate(new Date('2024-01-07T04:00Z')));
  const first = at(day.sunrise);
  assert.equal(first.hour,1);
  assert.equal(first.hourLord,'sun');
  assert.equal(at(first.end).hourLord,'venus');
  const dusk = at(day.sunset);
  assert.equal(dusk.hour,13);
  assert.equal(dusk.hourLord,'jupiter');
  assert.ok(dusk.end.jdTT-dusk.start.jdTT > first.end.jdTT-first.start.jdTT);
  const dawn = at(JulianTime.fromTT(day.sunrise.jdTT-1/1440));
  assert.equal(dawn.dayLord,'saturn');
  assert.equal(dawn.hour,24);
  assert.throws(()=>calculatePlanetaryHour({ time:natalTime,
    observer:{latitudeDeg:85,longitudeDeg:0},offsetMinutes:0 }),RangeError);
});
