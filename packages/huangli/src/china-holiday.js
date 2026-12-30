import { holidayStartMs, holidayDayCount, holidayStates, holidayNameIds, holidayNames } from './holiday-data.js';

const epoch = 2440588; // Civil day number of 1970-01-01.
const start = epoch + holidayStartMs / 86400000;
let states, names;

function stateAt(i) {
  states ??= atob(holidayStates);
  return (states.charCodeAt(i >> 2) >> (2 * (i & 3))) & 3;
}

function decodeNames() {
  const ids = atob(holidayNameIds), result = new Uint8Array(holidayDayCount);
  let n = 0;
  for (let i = 0; i < result.length; i++) {
    if (!stateAt(i)) continue;
    result[i] = (ids.charCodeAt(n >> 1) >> (4 * (n & 1))) & 15;
    n++;
  }
  return result;
}

// Use the calendar's display day, not its late-Zi rule day.
export function scheduleForDay(day) {
  const i = day - start;
  if (i < 0 || i >= holidayDayCount) return null;
  const state = stateAt(i), isWeekend = day % 7 >= 5;
  const isWorkday = state === 2 || (!isWeekend && state === 0);
  return Object.freeze({
    isWeekend, isHoliday: state === 1, isMakeupWorkday: isWeekend && state === 2,
    isWorkday, isRestDay: !isWorkday,
    holidayName: state ? holidayNames[(names ??= decodeNames())[i]] : null,
  });
}

export const ChinaHoliday = Object.freeze({
  lookup(year, month, day) {
    // setUTCFullYear unlike Date.UTC also treats years 0..99 literally.
    const date = new Date(0);
    if (![year, month, day].every(Number.isInteger)) throw new RangeError('Invalid civil date');
    date.setUTCFullYear(year, month - 1, day);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
      throw new RangeError('Invalid civil date');
    return scheduleForDay(epoch + date.getTime() / 86400000);
  },
});
