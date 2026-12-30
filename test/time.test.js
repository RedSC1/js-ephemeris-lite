import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DELTA_T_INFO,
  LEAP_SECOND_INFO,
  JulianTime,
  TIME_INFO,
  ZonedTime,
  asUt1JulianDay,
  decimalYearFromJulianDay,
  deltaTSeconds,
  deltaTSecondsFromTt,
  deltaTSecondsFromUt1,
  julianDay,
  taiMinusUtcSeconds,
  ttToUt1,
  ttToUtc,
  utcToTt,
  utcToUt1,
  ut1ToTt,
  ut1ToUtc,
} from '../src/time.js';

function near(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${actual} != ${expected} (tol ${tolerance})`);
}

test('Delta T decimal-year model matches the historical and future regression vectors', () => {
  const vectors = [
    [-1000, 25376.767224235009], [-720, 20447.47080356269], [-719.5, 20439.378864079797],
    [-100, 11602.303234989247], [0, 10481.710449402048], [399.999, 6560.6867828521281],
    [400, 6560.6772974532478], [1000, 1660.0380447300481], [1150, 1063.5014711492479],
    [1500, 294.53489439404802], [1600, 110.46212544684799], [1800, 18.622448672448002],
    [1850, 9.4555838788479996], [1900, -1.9444591547520003], [1952.999, 29.999799902216367],
    [1953, 30], [1953.25, 30.049765625], [1961.5, 33.6669718125],
    [1972.5, 42.79823908125], [2000, 63.8285276], [2016.5, 68.35282723125],
    [2024.25, 69.1662498625], [2025.5, 69.122116143750006],
    [2026, 69.11], [2026.5, 69.182374145169661],
    [2027, 69.3090088], [2027.5, 69.406981754261039],
    [2027.978082191781, 69.502062],
    [2028, 69.50653226035581], [2030, 69.92404625629857],
    [2050, 75.12918044167697], [2100, 95.94877435888078],
    [2200, 167.13572676517316], [2500, 855.8079820551554],
    [2800, 2591.81562783489], [3000, 4266.494523492896],
  ];
  for (const [year, expected] of vectors) near(deltaTSeconds(year), expected);
  assert.equal(DELTA_T_INFO.annualInterpolation, 'Catmull-Rom cubic Hermite');
  assert.equal(DELTA_T_INFO.annualEndYear, 2026);
  assert.equal(DELTA_T_INFO.futureFormulaStartYear, 2227.978082191781);
});

test('the repaired -720 join is continuous in value and first derivative', () => {
  const h = 1e-4;
  for (const boundary of [-820, -720]) {
    near(deltaTSeconds(boundary - 1e-9), deltaTSeconds(boundary + 1e-9), 1e-6);
    const leftRate = (deltaTSeconds(boundary) - deltaTSeconds(boundary - h)) / h;
    const rightRate = (deltaTSeconds(boundary + h) - deltaTSeconds(boundary)) / h;
    near(leftRate, rightRate, 2e-5);
  }
  assert.equal(DELTA_T_INFO.earlyJoinStartYear, -820);
});

test('the IERS-to-future Delta T join is continuous in value and first derivative', () => {
  const h = 1e-5;
  for (const boundary of [2026, 2027, 2027.978082191781, 2227.978082191781]) {
    near(deltaTSeconds(boundary - 1e-9), deltaTSeconds(boundary + 1e-9), 1e-7);
    const leftRate = (deltaTSeconds(boundary) - deltaTSeconds(boundary - h)) / h;
    const rightRate = (deltaTSeconds(boundary + h) - deltaTSeconds(boundary)) / h;
    near(leftRate, rightRate, 2e-5);
  }
});

test('JD conversion and TT/UT1 estimates match the reference vectors', () => {
  near(decimalYearFromJulianDay(2451545), 2000 + 0.5 / 366, 1e-14);
  const ut1Vectors = [
    [2451545, 63.828953311901095],
    [2460409.5, 69.16546285737981],
    [2460409.262037037, 69.16548791107354],
    [2448001.75, 57.055318493193894],
    [2086302.5, 1660.1071091292033],
  ];
  for (const [jd, expected] of ut1Vectors) near(deltaTSecondsFromUt1(jd), expected, 1e-11);
  near(deltaTSecondsFromTt(2451545), 63.82895268310147, 1e-11);
  near(deltaTSecondsFromTt(2460409.262837778), 69.16548791105099, 1e-11);
});

test('modern annual Delta T knots reproduce IERS 20 C04 January 1 values', () => {
  const vectors = [
    [1962, 33.9972242],
    [1970, 40.1806283],
    [1971, 41.1694978],
    [1972, 42.2294859],
    [1973, 43.3734056],
    [2000, 63.8285276],
    [2025, 69.1376779],
  ];
  for (const [year, expected] of vectors) {
    const jd = julianDay({ year, month: 1, day: 1 });
    near(deltaTSecondsFromUt1(jd), expected, 1e-7);
  }
});

test('TT and UT1 helpers round trip', () => {
  for (const jdTT of [2086302.5, 2451545, 2460409.262837778, 5373484.5]) {
    const jdUT1 = ttToUt1(jdTT);
    near(ut1ToTt(jdUT1), jdTT, 2e-10);
  }
});

test('TAI-UTC reproduces rubber-second drift and leap-second steps', () => {
  const fromMjd = mjd => mjd + 2400000.5;
  assert.equal(taiMinusUtcSeconds(fromMjd(36933.999)), null);
  near(taiMinusUtcSeconds(fromMjd(36934)), 0.943482, 1e-12);
  near(taiMinusUtcSeconds(fromMjd(37300)), 1.422818, 1e-12);
  near(taiMinusUtcSeconds(fromMjd(37512)), 1.64757, 1e-12);
  near(taiMinusUtcSeconds(fromMjd(38942)), 3.974706, 1e-12);
  near(taiMinusUtcSeconds(fromMjd(41317)), 10, 0);
  near(taiMinusUtcSeconds(fromMjd(41499) - 1 / 86400), 10, 0);
  near(taiMinusUtcSeconds(fromMjd(41499)), 11, 0);
  near(taiMinusUtcSeconds(fromMjd(57754)), 37, 0);
  assert.equal(LEAP_SECOND_INFO.bulletin, 'IERS Bulletin C 72');
});

test('UTC, TT and estimated UT1 conversions use the same physical instant', () => {
  const utc1972 = julianDay({ year: 1972, month: 1, day: 1 });
  near((utcToUt1(utc1972) - utc1972) * 86400, -0.0454859, 3e-5);

  const jdUTC = julianDay({ year: 2025, month: 1, day: 29, hour: 4, minute: 30 });
  const jdTT = utcToTt(jdUTC);
  const jdUT1 = utcToUt1(jdUTC);
  near((jdTT - jdUTC) * 86400, 69.184, 3e-5);
  near((jdTT - jdUT1) * 86400, deltaTSecondsFromTt(jdTT), 3e-5);
  near(ttToUtc(jdTT), jdUTC, 1e-12);
  near(ut1ToUtc(jdUT1), jdUTC, 1e-12);

  const historical = julianDay({ year: 1800, month: 1, day: 1 });
  near(utcToUt1(historical), historical, 0);
});

test('TT to UTC selects the first historical segment at the 1960 transition', () => {
  const start = julianDay({ year: 1960, month: 1, day: 1 });
  for (const seconds of [-60, -1, 0, 1, 10, 35, 36, 60]) {
    const utc = start + seconds / 86400;
    near(ttToUtc(utcToTt(utc)), utc, 5e-10);
    near(JulianTime.fromUTC(utc).jdUTC, utc, 5e-10);
    near(ut1ToUtc(utcToUt1(utc)), utc, 5e-10);
  }
});

test('JulianTime preserves TT event roots and restores JSON without a timezone', () => {
  for (const jdTT of [-450135.9998242189, 2086302.5, 2451545, 2461212.85, 5373484.5]) {
    const time = JulianTime.fromTT(jdTT);
    assert.equal(time.jdTT, jdTT);
    assert.equal(time.deltaTSeconds, deltaTSecondsFromTt(jdTT));
    assert.equal('offsetMinutes' in time, false);
    assert.ok(Object.isFrozen(time));
    assert.deepEqual(new JulianTime(JSON.parse(JSON.stringify(time))), time);
    for (const offset of [-720, 0, 345, 480, 840]) {
      const clock = time.toZonedTime(offset);
      assert.equal(clock.offsetMinutes, offset);
      near(clock.toJulianTime().jdUT1, time.jdUT1, 1e-9);
    }
  }
  for (const invalid of [null, {}, { jdTT: NaN, jdUT1: 0, deltaTSeconds: 0 }]) {
    assert.throws(() => new JulianTime(invalid), TypeError);
  }
  assert.throws(() => new JulianTime({ jdTT: 2451546, jdUT1: 2451545, deltaTSeconds: 0 }), RangeError);
});

test('JulianTime converts JavaScript Date through its Unix timestamp', () => {
  const epoch = JulianTime.fromDate(new Date(0));
  near(epoch.jdUTC, 2440587.5, 0);
  assert.notEqual(epoch.jdUT1, epoch.jdUTC);
  assert.equal(epoch.toUnixMilliseconds(), 0);

  const date = new Date('2025-01-29T04:30:15.250Z');
  const time = JulianTime.fromDate(date);
  near(time.jdUTC, 2440587.5 + date.getTime() / 86400000, 0);
  assert.notEqual(time.jdUT1, time.jdUTC);
  assert.ok(Math.abs(time.toDate().getTime() - date.getTime()) <= 1);
  assert.equal(asUt1JulianDay(time), time.jdUT1);
  assert.equal(TIME_INFO.utcConvention,
    'TAI-UTC history from 1960; earlier civil times use UTC≈UT1');
});

test('ZonedTime requires an offset and preserves the represented instant', () => {
  assert.throws(() => new ZonedTime({
    year: 2025, month: 1, day: 29, hour: 12, minute: 30,
  }), /offsetMinutes/);

  const zoned = new ZonedTime({
    year: 2025,
    month: 1,
    day: 29,
    hour: 12,
    minute: 30,
    second: 15.25,
    offsetMinutes: 480,
  });
  const expected = new Date('2025-01-29T04:30:15.250Z');
  assert.ok(Math.abs(zoned.toDate().getTime() - expected.getTime()) <= 1);

  const reconstructed = ZonedTime.fromDate(expected, 480);
  assert.deepEqual(
    [reconstructed.year, reconstructed.month, reconstructed.day,
      reconstructed.hour, reconstructed.minute, Math.round(reconstructed.second * 1000)],
    [2025, 1, 29, 12, 30, 15250],
  );
  near(reconstructed.toJulianTime().jdUT1, JulianTime.fromDate(expected).jdUT1, 1e-12);
});

test('ZonedTime converts directly between fixed offsets', () => {
  const china = new ZonedTime({
    year: 2025, month: 1, day: 29, hour: 12, minute: 30,
    second: 15.25, offsetMinutes: 480,
  });
  const utc = china.toUtc();
  assert.equal(utc.offsetMinutes, 0);
  assert.deepEqual(
    [utc.year, utc.month, utc.day, utc.hour, utc.minute],
    [2025, 1, 29, 4, 30],
  );
  near(utc.second, 15.25, 5e-5);
  assert.equal(utc.toZonedTime(480).offsetMinutes, 480);
  near(utc.toZonedTime(480).toJulianTime().jdUT1, china.toJulianTime().jdUT1, 1e-12);
});
