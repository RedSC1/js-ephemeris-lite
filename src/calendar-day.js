import { JulianTime, asUt1JulianDay, ut1ToUtc, utcToUt1, deltaTSecondsFromUt1, taiMinusUtcSeconds } from './time.js';

// Choose once per candidate midnight. If the limit is crossed between
// UTC and UT1 midnight, never undo a day that has already begun.
function useUt1Boundary(midnight) {
  const offset = taiMinusUtcSeconds(midnight);
  if (offset === null) return true;
  return Math.abs(deltaTSecondsFromUt1(utcToUt1(midnight)) - (offset + 32.184)) > 3600;
}

export function calendarDayNumber(time, offset, meanSolar) {
  const jdUT1 = asUt1JulianDay(time);
  const utDay = Math.floor(jdUT1 + offset + 0.5);
  if (meanSolar) return utDay;
  const utc = time instanceof JulianTime ? time.jdUTC : ut1ToUtc(jdUT1);
  const day = Math.floor(utc + offset + 0.5);
  return day !== utDay && useUt1Boundary(day - 0.5 - offset) ? utDay : day;
}

// Interpret an offset-adjusted calendar coordinate in the same time scale
// when choosing an astronomical search seed for a civil date.
export function boundaryTimeToUt1(jd, meanSolar) {
  return meanSolar || useUt1Boundary(jd) ? jd : utcToUt1(jd);
}
