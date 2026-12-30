import test from 'node:test';
import assert from 'node:assert/strict';
import { ChinaHoliday, HuangliCalendar } from 'huangli-lite';

test('schedule follows display date, not late Zi or festival filters', () => {
  const cal = new HuangliCalendar({ ratHourMode: 'next-day', festivalMode: 'major' });
  for (const [day, weekend, off, makeup, work, name] of [
    [1, false, true, false, false, '元旦'],
    [3, true, true, false, false, '元旦'],
    [4, true, false, true, true, '元旦'],
    [5, false, false, false, true, null],
    [10, true, false, false, false, null],
  ]) {
    const d = cal.getDay(2026, 1, day, { hour: 23 });
    const expected = { isWeekend: weekend, isHoliday: off, isMakeupWorkday: makeup,
      isWorkday: work, isRestDay: !work, holidayName: name };
    assert.deepEqual(d.holidaySchedule, expected);
    assert.deepEqual(ChinaHoliday.lookup(2026, 1, day), expected);
    for (const key of Object.keys(expected)) assert.equal(d[key], expected[key]);
  }
  assert(!cal.getDay(2026, 1, 4).festivals.includes('元旦'));
});

test('cross-year, combined holidays, ordinary weekends and weekday work notices', () => {
  const { lookup } = ChinaHoliday;
  assert.equal(lookup(2006, 12, 30).isMakeupWorkday, true);
  assert.equal(lookup(2022, 12, 31).holidayName, '元旦');
  assert.equal(lookup(2023, 10, 1).holidayName, '中秋节、国庆节');
  assert.equal(lookup(2024, 2, 29).isWorkday, true);
  assert.equal(lookup(2027, 10, 9).isMakeupWorkday, true);
  assert.equal(lookup(2020, 2, 3).isMakeupWorkday, false);
  assert.equal(lookup(2020, 2, 3).isWorkday, true);
  assert.equal(lookup(2023, 12, 31).isHoliday, false);
  assert.equal(lookup(2023, 12, 31).holidayName, null);
});

test('uncovered dates do not imply a work schedule; invalid dates throw', () => {
  for (const date of [[2006, 12, 29], [2028, 1, 1], [99, 1, 1]])
    assert.equal(ChinaHoliday.lookup(...date), null);
  for (const date of [[2023, 2, 29], [2026, 13, 1], [2026, 1, 1.1]])
    assert.throws(() => ChinaHoliday.lookup(...date), RangeError);
  const d = new HuangliCalendar().getDay(2028, 1, 1);
  assert.equal(d.isWeekend, true);
  for (const key of ['holidaySchedule', 'isHoliday', 'isWorkday', 'isRestDay', 'isMakeupWorkday', 'holidayName'])
    assert.equal(d[key], null);
});

test('all 7672 dates agree with the Dart coverage and counts', () => {
  let off = 0, makeup = 0, named = 0;
  for (let i = 0; i < 7672; i++) {
    const t = new Date(Date.UTC(2006, 11, 30 + i));
    const d = ChinaHoliday.lookup(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
    assert.equal(d.isWeekend, [0, 6].includes(t.getUTCDay()));
    assert.equal(d.isRestDay, d.isHoliday || (d.isWeekend && !d.isMakeupWorkday));
    assert.equal(d.isWorkday, !d.isRestDay);
    if (d.isHoliday) off++;
    if (d.isMakeupWorkday) makeup++;
    if (d.holidayName !== null) named++;
  }
  assert.deepEqual([off, makeup, named], [574, 137, 712]);
});
