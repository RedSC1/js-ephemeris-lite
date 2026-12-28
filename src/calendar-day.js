import { JulianTime, asUt1JulianDay, ut1ToTt, utcToTt, utcToUt1, deltaTSecondsFromUt1, taiMinusUtcSeconds } from './time.js';

// Choose once per candidate midnight. If the limit is crossed between
// UTC and UT1 midnight, never undo a day that has already begun.
function useUt1Boundary(midnight) {
  const offset = taiMinusUtcSeconds(midnight);
  if (offset === null) return true;
  return Math.abs(deltaTSecondsFromUt1(utcToUt1(midnight)) - (offset + 32.184)) > 3600;
}

export function calendarDayNumber(time, offset, meanSolar) {
  const jdUT1 = asUt1JulianDay(time);
  if (meanSolar) return Math.floor(jdUT1 + offset + 0.5);
  // Only the nearest local UT1 midnight can move (by at most one hour).
  // Compare in TT: a UTC JD cannot distinguish 23:59:60 from 00:00:00.
  const day = Math.floor(jdUT1 + offset) + 1;
  const midnight = day - 0.5 - offset;
  const boundaryTT = useUt1Boundary(midnight) ? ut1ToTt(midnight) : utcToTt(midnight);
  const tt = time instanceof JulianTime ? time.jdTT : ut1ToTt(jdUT1);
  return tt < boundaryTT ? day - 1 : day;
}

// Interpret an offset-adjusted calendar coordinate in the same time scale
// when choosing an astronomical search seed for a civil date.
export function boundaryTimeToUt1(jd, meanSolar) {
  return meanSolar || useUt1Boundary(jd) ? jd : utcToUt1(jd);
}
