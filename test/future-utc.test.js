import test from 'node:test';
import assert from 'node:assert/strict';
import { JulianTime, julianDay, taiMinusUtcSeconds, utcToTt, utcToUt1,
  ut1ToUtc, ttToUtc, ut1ToTt } from '../src/time.js';
import { calculateChineseCalendarYear, solarToLunar, instantToLunar, lunarToSolar } from '../src/chinese-calendar.js';

import { calendarDayNumber } from '../src/calendar-day.js';
import { getQiShuoYear } from '../src/qi-shuo.js';

test('late UTC cutoff shortens only the transition month', () => {
  const opts = { utcBoundaryEndJd: 5337193 };
  for (const day of [1, 2, 3, 27, 28]) {
    const solar = { year: 9900, month: day <= 12 ? 8 : 9, day: day <= 12 ? 19 + day : day - 12 };
    const lunar = solarToLunar(solar, opts);
    assert.equal(lunar.day, day === 28 ? 1 : day);
    if (day < 28) assert.equal(lunar.monthDays, 27);
    assert.deepEqual(lunarToSolar(lunar, opts), solar);
  }
});

test('2016 positive leap second belongs to Dec 31 UTC and Jan 1 in Beijing', () => {
  const midnight = utcToTt(2457754.5);
  const beijing = utcToTt(2457754.5 - 8 / 24);
  function check(tt, utcOffsetMinutes, expected) {
    const opts = { mode: 'local-astronomical', utcOffsetMinutes };
    const time = JulianTime.fromTT(tt);
    for (const input of [time, time.jdUT1]) {
      const date = instantToLunar(input, opts);
      assert.deepEqual([date.year, date.month, date.day], [2016, 12, expected]);
    }
  }
  // The final second before UTC midnight is 23:59:60.
  for (const seconds of [-1.5, -1, -0.5, -0.001, 0, 0.5]) {
    check(midnight + seconds / 86400, 0, seconds < 0 ? 3 : 4);
    check(midnight + seconds / 86400, 480, 4);
  }
  check(beijing - 0.5 / 86400, 480, 3);
  check(beijing, 480, 4);
});

test('the calendar cutoff never changes UTC or reverses an existing day', () => {
  const cut = 2792177.9513070467;
  for (const u of [cut - 1 / 86400, cut + 1 / 86400, 4000000]) {
    const utc = ut1ToUtc(u);
    assert.equal(taiMinusUtcSeconds(utc), 37);
    assert.ok(Math.abs(ttToUtc(ut1ToTt(u)) - utc) < 1e-9);
    assert.ok(Math.abs(utcToUt1(utc) - u) < 1e-9);
  }
  // UTC−11:30 puts the crossing between the two candidate midnights.
  for (const s of [-1, 1]) assert.equal(calendarDayNumber(cut + s / 86400, -690 / 1440, false), 2792178);
});

test('UTC cutoff is local to a calendar and applies to both lunar dates and event tables', () => {
  const mode = 'china-astronomical';
  const midnight = 2792451 - 0.5 - 8 / 24;
  for (const utcBoundaryEndJd of [2792453, Infinity, midnight]) {
    const opts = { mode, utcBoundaryEndJd };
    const utc = utcBoundaryEndJd !== midnight;
    const day = instantToLunar(midnight - 0.5 / 24, opts);
    assert.equal(day.day, utc ? 30 : 29);
    assert.equal(lunarToSolar(day, opts).day, utc ? 15 : 14);
    const event = getQiShuoYear(2933, opts).events.find(e => e.localCivilDayNumber === 2792452);
    assert.equal(event.assignedCivilDayNumber, utc ? 2792452 : 2792451);
  }
  assert.throws(() => instantToLunar(midnight, {utcBoundaryEndJd: NaN}), RangeError);
  assert.throws(() => getQiShuoYear(2933, {utcBoundaryEndJd: -Infinity}), RangeError);
  const far = JulianTime.fromUT1(5008295);
  assert.equal(calendarDayNumber(far, 0, false, Infinity), Math.floor(far.jdUTC + 0.5));
  assert.equal(calendarDayNumber(far, 0, true, Infinity), 5008295);
});

test('Beijing midnight and new moon with UT1 day assignment', () => {
  const opts = { mode: 'china-astronomical' };
  // At 15:30 UT1, Beijing has passed midnight before the cutoff but not after.
  for (const [jd, expected] of [[2792177, [21, 22, 22]], [2792178, [22, 22, 23]]]) {
    assert.deepEqual([2.5, 3.5, 4.5].map(h => instantToLunar(jd + h / 24, opts).day), expected);
  }
  const m = calculateChineseCalendarYear(2792451, opts).months.find(x => x.firstCivilDayNumber === 2792451);
  assert.equal(Math.floor(m.newMoon.jdUTC + 8 / 24 + 0.5), 2792452);
  const event = getQiShuoYear(2933, opts).events.find(e => e.assignedCivilDayNumber === 2792451);
  assert.equal(event.localCivilDayNumber, 2792452);
  const midnight = 2792451 - 0.5 - 8 / 24;
  const prev = instantToLunar(midnight - 1 / 86400, opts);
  const start = instantToLunar(midnight, opts);
  assert.deepEqual([prev.day, prev.monthDays, start.day, start.monthDays], [29, 29, 1, 30]);
  assert.deepEqual(lunarToSolar(start, opts), { year: 2933, month: 5, day: 15 });
});

test('months crossing the cutoff are contiguous and round-trip', () => {
  const opts = { mode: 'china-astronomical' };
  const leaps = [];
  let next;
  for (let year = 2930; year <= 2935; year++) {
    const w = calculateChineseCalendarYear(julianDay({ year, month: 6, day: 1 }), opts);
    for (const m of w.months.slice(0, w.leapMonthIndex < 0 ? 12 : 13)) {
      if (next !== undefined) assert.equal(m.firstCivilDayNumber, next);
      next = m.firstCivilDayNumber + m.dayCount;
      assert.ok([29, 30].includes(m.dayCount));
      if (m.isLeap) leaps.push([m.lunarYear, m.month]);
      for (const day of [1, m.dayCount]) {
        const date = { year: m.lunarYear, month: m.month, isLeap: m.isLeap, day };
        const solar = lunarToSolar(date, opts);
        assert.equal(julianDay({ ...solar, hour: 12 }), m.firstCivilDayNumber + day - 1);
        const result = solarToLunar(solar, opts);
        for (const k of Object.keys(date)) assert.equal(result[k], date[k]);
      }
    }
  }
  assert.deepEqual(leaps, [[2932, 7], [2935, 5]]);
});
