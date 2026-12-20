import { JulianTime, asUt1JulianDay, ut1ToUtc, utcToUt1 } from './time.js';

// Civil clock boundaries are UTC + fixed offset; a mean-solar meridian
// instead uses UT1 + longitude/360. Numeric instants are always UT1 inputs.
export function calendarDayNumber(time, offset, meanSolar) {
  const jdUT1 = asUt1JulianDay(time);
  const jd = meanSolar ? jdUT1
    : time instanceof JulianTime ? time.jdUTC : ut1ToUtc(jdUT1);
  return Math.floor(jd + offset + 0.5);
}

// Interpret an offset-adjusted calendar coordinate in the same time scale
// when choosing an astronomical search seed for a civil date.
export function boundaryTimeToUt1(jd, meanSolar) {
  return meanSolar ? jd : utcToUt1(jd);
}
