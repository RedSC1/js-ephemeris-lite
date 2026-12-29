import { JulianTime, asUt1JulianDay, ut1ToTt, utcToTt, utcToUt1, taiMinusUtcSeconds } from './time.js';

// First future |UT1-UTC| = 3600 s of the built-in model, expressed in
// nominal UTC JD (UT1 JD 2792177.9513070467 + 1 hour). Never query-dependent.
export function utcBoundaryEnd(value = 2792177.992973713) {
  if (!Number.isFinite(value) && value !== Infinity) throw new RangeError('invalid utcBoundaryEndJd');
  return value;
}

export function calendarDayNumber(time, offset, meanSolar, end = utcBoundaryEnd()) {
  const ut = asUt1JulianDay(time);
  const utDay = Math.floor(ut + offset + 0.5);
  if (meanSolar || utDay - 0.5 - offset >= end) return utDay;
  // Locate UTC midnight from TT, not UT1: the caller can keep UTC indefinitely.
  const tt = time instanceof JulianTime ? time.jdTT : ut1ToTt(ut);
  const day = Math.floor(tt + offset) + 1;
  const midnight = day - 0.5 - offset;
  if (taiMinusUtcSeconds(midnight) === null) return utDay;
  // A UTC date cannot start before its selected UT1 midnight.
  if (midnight >= end) return Math.ceil(end + offset + 0.5) - 1;
  return tt < utcToTt(midnight) ? day - 1 : day;
}

export function boundaryTimeToUt1(jd, meanSolar, end, offset) {
  const midnight = Math.floor(jd + offset + 0.5) - 0.5 - offset;
  return meanSolar || midnight >= end || taiMinusUtcSeconds(midnight) === null ? jd : utcToUt1(jd);
}
