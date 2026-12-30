const SECONDS_PER_DAY = 86400;
const MILLISECONDS_PER_DAY = 86400000;
const UNIX_EPOCH_JD = 2440587.5;
const MJD_OFFSET = 2400000.5;
const TT_MINUS_TAI_SECONDS = 32.184;
const UTC_HISTORY_START_JD = 2436934.5; // 1960-01-01 00:00 UTC
const S15_START_YEAR = -720;
const EARLY_JOIN_START_YEAR = -820;

// TAI-UTC history. Before 1972, UTC used piecewise frequency offsets (the
// so-called rubber seconds), so the offset changes linearly inside a segment.
// From 1972 onward it is a step function changed by leap seconds. Columns are
// [effective MJD, base seconds, reference MJD, drift seconds per UTC day].
//
// Sources:
// - IERS UTC-TAI.history (1961-1971)
// - IERS Leap_Second.dat, Bulletin C 72 (1972 onward; valid through 2027-06-28)
// - the 1960 segment follows the historical expression used by IAU SOFA/ERFA
const TAI_MINUS_UTC_HISTORY = [
  [36934, 1.4178180, 37300, 0.0012960],
  [37300, 1.4228180, 37300, 0.0012960],
  [37512, 1.3728180, 37300, 0.0012960],
  [37665, 1.8458580, 37665, 0.0011232],
  [38334, 1.9458580, 37665, 0.0011232],
  [38395, 3.2401300, 38761, 0.0012960],
  [38486, 3.3401300, 38761, 0.0012960],
  [38639, 3.4401300, 38761, 0.0012960],
  [38761, 3.5401300, 38761, 0.0012960],
  [38820, 3.6401300, 38761, 0.0012960],
  [38942, 3.7401300, 38761, 0.0012960],
  [39004, 3.8401300, 38761, 0.0012960],
  [39126, 4.3131700, 39126, 0.0025920],
  [39887, 4.2131700, 39126, 0.0025920],
  [41317, 10, 41317, 0],
  [41499, 11, 41499, 0],
  [41683, 12, 41683, 0],
  [42048, 13, 42048, 0],
  [42413, 14, 42413, 0],
  [42778, 15, 42778, 0],
  [43144, 16, 43144, 0],
  [43509, 17, 43509, 0],
  [43874, 18, 43874, 0],
  [44239, 19, 44239, 0],
  [44786, 20, 44786, 0],
  [45151, 21, 45151, 0],
  [45516, 22, 45516, 0],
  [46247, 23, 46247, 0],
  [47161, 24, 47161, 0],
  [47892, 25, 47892, 0],
  [48257, 26, 48257, 0],
  [48804, 27, 48804, 0],
  [49169, 28, 49169, 0],
  [49534, 29, 49534, 0],
  [50083, 30, 50083, 0],
  [50630, 31, 50630, 0],
  [51179, 32, 51179, 0],
  [53736, 33, 53736, 0],
  [54832, 34, 54832, 0],
  [56109, 35, 56109, 0],
  [57204, 36, 57204, 0],
  [57754, 37, 57754, 0],
];

// Stephenson, Morrison & Hohenkerk (2016), stored as
// [start year, end year, cubic, quadratic, linear, constant].
// The local coordinate of each segment runs from 0 to 1.
const S15_SPLINE = [
  [-720, -100, 409.160, 776.247, -9999.586, 20371.848],
  [-100, 400, -503.433, 1303.151, -5822.270, 11557.668],
  [400, 1000, 1085.087, -298.291, -5671.519, 6535.116],
  [1000, 1150, -25.346, 184.811, -753.210, 1650.393],
  [1150, 1300, -24.641, 108.771, -459.628, 1056.647],
  [1300, 1500, -29.414, 61.953, -421.345, 681.149],
  [1500, 1600, 16.197, -6.572, -192.841, 292.343],
  [1600, 1650, 3.018, 10.505, -78.697, 109.127],
  [1650, 1720, -2.127, 38.333, -68.089, 43.952],
  [1720, 1800, -37.939, 41.731, 2.507, 12.068],
  [1800, 1810, 1.918, -1.126, -3.481, 18.367],
  [1810, 1820, -3.812, 4.629, 0.021, 15.678],
  [1820, 1830, 3.250, -6.806, -2.157, 16.516],
  [1830, 1840, -0.096, 2.944, -6.018, 10.804],
  [1840, 1850, -0.539, 2.658, -0.416, 7.634],
  [1850, 1855, -0.883, 0.261, 1.642, 9.338],
  [1855, 1860, 1.558, -2.389, -0.486, 10.357],
  [1860, 1865, -2.477, 2.284, -0.591, 9.040],
  [1865, 1870, 2.720, -5.148, -3.456, 8.255],
  [1870, 1875, -0.914, 3.011, -5.593, 2.371],
  [1875, 1880, -0.039, 0.269, -2.314, -1.126],
  [1880, 1885, 0.563, 0.152, -1.893, -3.210],
  [1885, 1890, -1.438, 1.842, 0.101, -4.388],
  [1890, 1895, 1.871, -2.474, -0.531, -3.884],
  [1895, 1900, -0.232, 3.138, 0.134, -5.017],
  [1900, 1905, -1.257, 2.443, 5.715, -1.977],
  [1905, 1910, 0.720, -1.329, 6.828, 4.923],
  [1910, 1915, -0.825, 0.831, 6.330, 11.142],
  [1915, 1920, 0.262, -1.643, 5.518, 17.479],
  [1920, 1925, 0.008, -0.856, 3.020, 21.617],
  [1925, 1930, 0.127, -0.831, 1.333, 23.789],
  [1930, 1935, 0.142, -0.449, 0.052, 24.418],
  [1935, 1940, 0.702, -0.022, -0.419, 24.164],
  [1940, 1945, -1.106, 2.086, 1.645, 24.426],
  [1945, 1950, 0.614, -1.232, 2.499, 27.050],
  [1950, 1953, -0.277, 0.220, 1.127, 28.932],
];

// Delta-T at January 1 of each year. Values from 1962 through 2025 are derived
// from the IERS 20 C04 daily UT1-UTC series and the TAI-UTC history; the final
// two ordinates are the short IERS forecast used by this model. Older values
// retain the historical annual series. Since the years are consecutive,
// storing just the ordinates avoids repeating them.
const ANNUAL_START_YEAR = 1953;
const ANNUAL_DELTA_T = [
  30.00, 30.20, 30.41, 30.76, 31.34, 32.03, 32.65, 33.07,
  33.36, 33.9972242, 34.4734688, 35.0306890, 35.7424214,
  36.5444356, 37.4319848, 38.2951785, 39.2049368, 40.1806283,
  41.1694978, 42.2294859, 43.3734056, 44.4847004, 45.4761069,
  46.4581776, 47.5199648, 48.5347002, 49.5855737, 50.5389586,
  51.3804497, 52.1665149, 52.9565861, 53.7864260, 54.3431277,
  54.8704206, 55.3221360, 55.8196968, 56.3000556, 56.8552175,
  57.5653172, 58.3091370, 59.1217993, 59.9844847, 60.7853010,
  61.6286015, 62.2950800, 62.9658768, 63.4673346, 63.8285276,
  64.0907744, 64.2998175, 64.4734430, 64.5735821, 64.6876316,
  64.8452069, 65.1463947, 65.4572632, 65.7768351, 66.0698641,
  66.3245188, 66.6030411, 66.9069435, 67.2810662, 67.6439282,
  68.1024878, 68.5927130, 68.9676433, 69.2201567, 69.3611665,
  69.3593654, 69.2945073, 69.2038475, 69.1752428, 69.1376779,
  69.11, 69.10,
];
const ANNUAL_END_YEAR = 2026;
const FUTURE_START_YEAR = 2027.978082191781;
const FUTURE_END_YEAR = FUTURE_START_YEAR + 200;

function longTermDeltaT(year) {
  const u = (year - 1820) / 100;
  return -20 + 32 * u * u;
}

function longTermDeltaTRate(year) {
  return 64 * (year - 1820) / 10000;
}

function futureDeltaT(year) {
  const u = (year - 1825) / 100;
  // Offset sets the periodic model to 69.502062 s at the forecast end.
  return -293.9754415302561 + 32.50725 * u * u
    + 348.7880578 * Math.cos(0.41887902047863906 * u)
    + 0.58635 * Math.sin(0.33756972584642919 * (year - 2013.91314));
}

function evaluateS15(year) {
  for (const [x0, x1, a3, a2, a1, a0] of S15_SPLINE) {
    if (year >= x0 && year < x1) {
      const x = (year - x0) / (x1 - x0);
      return ((a3 * x + a2) * x + a1) * x + a0;
    }
  }
  const [, , a3, a2, a1, a0] = S15_SPLINE.at(-1);
  return ((a3 + a2) + a1) + a0;
}

function evaluateS15Rate(year) {
  for (const [x0, x1, a3, a2, a1] of S15_SPLINE) {
    if (year >= x0 && year < x1) {
      const x = (year - x0) / (x1 - x0);
      return (3 * a3 * x * x + 2 * a2 * x + a1) / (x1 - x0);
    }
  }
  const [x0, x1, a3, a2, a1] = S15_SPLINE.at(-1);
  return (3 * a3 + 2 * a2 + a1) / (x1 - x0);
}

// Historical DE441 tidal convention, as in Taiyin 1.4.0. The historical
// spline and long-term parabola have distinct source accelerations.
function tidalCorrection(year, baseline) {
  return -0.91072 * (-25.936 - baseline) * ((year - 1955.5) / 100) ** 2;
}
function tidalCorrectionRate(year, baseline) {
  return -0.91072 * (-25.936 - baseline) * 2 * (year - 1955.5) / 10000;
}

// Bridge the two corrected historical models with matching endpoint slopes.
function earlyJoinDeltaT(year) {
  const x0 = EARLY_JOIN_START_YEAR;
  const x1 = S15_START_YEAR;
  const span = x1 - x0;
  const x = (year - x0) / span;
  const x2 = x * x;
  const x3 = x2 * x;
  const p0 = longTermDeltaT(x0) + tidalCorrection(x0, -26);
  const p1 = evaluateS15(x1) + tidalCorrection(x1, -25.82);
  const m0 = (longTermDeltaTRate(x0) + tidalCorrectionRate(x0, -26)) * span;
  const m1 = (evaluateS15Rate(x1) + tidalCorrectionRate(x1, -25.82)) * span;
  return (2 * x3 - 3 * x2 + 1) * p0
    + (x3 - 2 * x2 + x) * m0
    + (-2 * x3 + 3 * x2) * p1
    + (x3 - x2) * m1;
}

// Preserve the measured 1953 ordinate and the annual right tangent.
function historicalDeltaT(year) {
  const [start, end, a3, a2, a1, a0] = S15_SPLINE.at(-2);
  if (year < end) return evaluateS15(year) + tidalCorrection(year, -25.82);
  const span = ANNUAL_START_YEAR - end, x = (year - end) / span;
  const x2 = x * x, x3 = x2 * x;
  const p0 = a3 + a2 + a1 + a0 + tidalCorrection(end, -25.82);
  const p1 = ANNUAL_DELTA_T[0];
  const m0 = ((3 * a3 + 2 * a2 + a1) / (end - start) + tidalCorrectionRate(end, -25.82)) * span;
  const m1 = (ANNUAL_DELTA_T[1] - p1) * span;
  return (2 * x3 - 3 * x2 + 1) * p0 + (x3 - 2 * x2 + x) * m0
    + (-2 * x3 + 3 * x2) * p1 + (x3 - x2) * m1;
}

// Catmull-Rom represented as cubic Hermite interpolation. At either end of
// the annual table a duplicated control point gives the same one-sided slope
// convention as the C++ implementation.
function interpolateAnnualDeltaT(year) {
  const index = Math.floor(year) - ANNUAL_START_YEAR;
  const i0 = Math.max(index - 1, 0);
  const i1 = index;
  const i2 = Math.min(index + 1, ANNUAL_DELTA_T.length - 1);
  const i3 = Math.min(index + 2, ANNUAL_DELTA_T.length - 1);
  const t0 = ANNUAL_START_YEAR + i0;
  const t1 = ANNUAL_START_YEAR + i1;
  const t2 = ANNUAL_START_YEAR + i2;
  const t3 = ANNUAL_START_YEAR + i3;
  const p0 = ANNUAL_DELTA_T[i0];
  const p1 = ANNUAL_DELTA_T[i1];
  const p2 = ANNUAL_DELTA_T[i2];
  const p3 = ANNUAL_DELTA_T[i3];
  const dt = t2 - t1;
  const x = (year - t1) / dt;
  const m1 = (p2 - p0) / (t2 - t0) * dt;
  const m2 = (p3 - p1) / (t3 - t1) * dt;
  const x2 = x * x;
  const x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * p1
    + (x3 - 2 * x2 + x) * m1
    + (-2 * x3 + 3 * x2) * p2
    + (x3 - x2) * m2;
}

function futureHermite(x, p0, p1, m0, m1) {
  const x2 = x * x;
  const x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * p0
    + (x3 - 2 * x2 + x) * m0
    + (-2 * x3 + 3 * x2) * p1
    + (x3 - x2) * m1;
}

// IERS Bulletin A, 2026-12-17, and 200-year bridge to the periodic model.
// Pre-2026 annual interpolation and historical tidal correction are unchanged.
function futureJoinDeltaT(year) {
  const p0 = 69.11, p1 = 69.3090088, p2 = 69.502062;
  const m0 = (69.10 - 69.1376779) / 2;
  const m1 = (p2 - p0) / (FUTURE_START_YEAR - 2026);
  const m2 = 0.20390351342465754;
  if (year >= FUTURE_START_YEAR) {
    const span = FUTURE_END_YEAR - FUTURE_START_YEAR;
    return futureHermite((year - FUTURE_START_YEAR) / span, p2,
      futureDeltaT(FUTURE_END_YEAR), m2 * span,
      0.9710321129081669 * span /* periodic derivative at the join */);
  }
  if (year >= 2027) {
    const span = FUTURE_START_YEAR - 2027;
    return futureHermite((year - 2027) / span, p1, p2, m1 * span, m2 * span);
  }
  return futureHermite(year - 2026, p0, p1, m0, m1);
}

/** Estimated TT - UT1 in seconds for a decimal calendar year. */
export function deltaTSeconds(decimalYear) {
  if (!Number.isFinite(decimalYear)) return decimalYear;
  if (decimalYear >= S15_START_YEAR && decimalYear < ANNUAL_START_YEAR) {
    return historicalDeltaT(decimalYear);
  }
  if (decimalYear >= ANNUAL_START_YEAR && decimalYear < ANNUAL_END_YEAR) {
    return interpolateAnnualDeltaT(decimalYear);
  }
  if (decimalYear < EARLY_JOIN_START_YEAR) {
    return longTermDeltaT(decimalYear) + tidalCorrection(decimalYear, -26);
  }
  if (decimalYear < S15_START_YEAR) return earlyJoinDeltaT(decimalYear);
  if (decimalYear < FUTURE_END_YEAR) return futureJoinDeltaT(decimalYear);
  return futureDeltaT(decimalYear);
}

function julianDayAtYearStart(year) {
  let adjustedYear = year - 1;
  const adjustedMonth = 13;
  let gregorianCorrection = 0;
  if (year > 1582) {
    const century = Math.trunc(adjustedYear / 100);
    gregorianCorrection = 2 - century + Math.trunc(century / 4);
  }
  return Math.floor(365.25 * (adjustedYear + 4716))
    + Math.floor(30.6001 * (adjustedMonth + 1))
    + 1 + gregorianCorrection - 1524.5;
}

/** Hybrid Julian/Gregorian calendar to Julian Day (switch at 1582-10-15). */
export function julianDay({ year, month, day, hour = 0, minute = 0, second = 0 }) {
  if (![year, month, day, hour, minute, second].every(Number.isFinite)) {
    throw new TypeError('calendar fields must be finite');
  }
  let adjustedYear = Math.trunc(year);
  let adjustedMonth = Math.trunc(month);
  if (adjustedMonth <= 2) {
    adjustedYear -= 1;
    adjustedMonth += 12;
  }
  const isGregorian = year > 1582
    || (year === 1582 && (month > 10 || (month === 10 && day >= 15)));
  let correction = 0;
  if (isGregorian) {
    const century = Math.trunc(adjustedYear / 100);
    correction = 2 - century + Math.trunc(century / 4);
  }
  const dayFraction = (hour + (minute + second / 60) / 60) / 24;
  return Math.floor(365.25 * (adjustedYear + 4716))
    + Math.floor(30.6001 * (adjustedMonth + 1))
    + day + dayFraction + correction - 1524.5;
}

/** Julian Day to the hybrid Julian/Gregorian calendar used by the C++ layer. */
export function calendarDateFromJulianDay(jd) {
  if (!Number.isFinite(jd)) throw new TypeError('jd must be finite');
  const shifted = jd + 0.5;
  const z = Math.floor(shifted);
  const fraction = shifted - z;
  let a = z;
  if (z >= 2299161) {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    a = z + 1 + alpha - Math.trunc(alpha / 4);
  }
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const dayDecimal = b - d - Math.floor(30.6001 * e) + fraction;
  const day = Math.floor(dayDecimal);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  let seconds = (dayDecimal - day) * SECONDS_PER_DAY;
  const hour = Math.floor(seconds / 3600);
  seconds -= hour * 3600;
  const minute = Math.floor(seconds / 60);
  return { year, month, day, hour, minute, second: seconds - minute * 60 };
}

/**
 * Convert a Julian Day to a decimal year using the historical calendar switch
 * at 1582-10-15, matching the source C++ time layer.
 */
export function decimalYearFromJulianDay(jd) {
  if (!Number.isFinite(jd)) return jd;
  const { year } = calendarDateFromJulianDay(jd);
  const start = julianDayAtYearStart(year);
  const next = julianDayAtYearStart(year + 1);
  return year + (jd - start) / (next - start);
}

/** Estimated TT - UT1 at a UT1 Julian Day. */
export function deltaTSecondsFromUt1(jdUT1) {
  return deltaTSeconds(decimalYearFromJulianDay(jdUT1));
}

/** Estimated TT - UT1 at a TT Julian Day (two fixed-point refinements). */
export function deltaTSecondsFromTt(jdTT) {
  let jdUT1 = jdTT;
  let deltaT = 0;
  for (let iteration = 0; iteration < 2; iteration += 1) {
    deltaT = deltaTSecondsFromUt1(jdUT1);
    jdUT1 = jdTT - deltaT / SECONDS_PER_DAY;
  }
  return deltaT;
}

/** Convert TT to estimated UT1 with TT - UT1 = Delta T. */
export function ttToUt1(jdTT, deltaT = deltaTSecondsFromTt(jdTT)) {
  return jdTT - deltaT / SECONDS_PER_DAY;
}

/** Convert UT1 to TT with TT - UT1 = Delta T. */
export function ut1ToTt(jdUT1, deltaT = deltaTSecondsFromUt1(jdUT1)) {
  return jdUT1 + deltaT / SECONDS_PER_DAY;
}

/** TAI - UTC in seconds, or null before the UTC history begins in 1960. */
export function taiMinusUtcSeconds(jdUTC) {
  if (!Number.isFinite(jdUTC)) throw new TypeError('jdUTC must be finite');
  if (jdUTC < UTC_HISTORY_START_JD) return null;
  const mjd = jdUTC - MJD_OFFSET;
  for (let index = TAI_MINUS_UTC_HISTORY.length - 1; index >= 0; index -= 1) {
    const [effectiveMjd, baseSeconds, referenceMjd, driftPerDay] = TAI_MINUS_UTC_HISTORY[index];
    if (mjd >= effectiveMjd) {
      return baseSeconds + (mjd - referenceMjd) * driftPerDay;
    }
  }
  return null;
}

/**
 * Convert a civil UTC Julian Day to TT.
 *
 * Since 1960 this applies the bundled historical TAI-UTC value:
 *   TT = UTC + (TAI - UTC) + 32.184 s
 * The 1960-1971 value includes the former linear UTC frequency adjustments;
 * from 1972 onward it is the leap-second step value. Before standardized UTC
 * history is available, the library keeps its long-range UTC≈UT1 convention.
 */
export function utcToTt(jdUTC) {
  const taiMinusUtc = taiMinusUtcSeconds(jdUTC);
  if (taiMinusUtc === null) return ut1ToTt(jdUTC);
  return jdUTC + (taiMinusUtc + TT_MINUS_TAI_SECONDS) / SECONDS_PER_DAY;
}

const UTC_HISTORY_START_TT = utcToTt(UTC_HISTORY_START_JD);

/**
 * Convert TT to civil UTC by reversing utcToTt(). The short iteration only
 * selects the correct TAI-UTC segment around a step boundary; JavaScript Date
 * itself cannot represent the special 23:59:60 label of a positive leap second.
 */
export function ttToUtc(jdTT) {
  if (!Number.isFinite(jdTT)) throw new TypeError('jdTT must be finite');
  // The history starts at a UTC epoch, not at an estimated UT1 epoch or an
  // initial guess based on the latest leap-second offset.
  if (jdTT < UTC_HISTORY_START_TT) return ttToUt1(jdTT);
  let jdUTC = Math.max(UTC_HISTORY_START_JD,
    jdTT - (TAI_MINUS_UTC_HISTORY.at(-1)[1] + TT_MINUS_TAI_SECONDS) / SECONDS_PER_DAY);
  for (let iteration = 0; iteration < 3; iteration += 1) {
    const taiMinusUtc = taiMinusUtcSeconds(jdUTC);
    jdUTC = Math.max(UTC_HISTORY_START_JD,
      jdTT - (taiMinusUtc + TT_MINUS_TAI_SECONDS) / SECONDS_PER_DAY);
  }
  return jdUTC;
}

/**
 * Convert UTC to estimated UT1:
 *   UT1 = UTC + (TAI - UTC) + 32.184 s - Delta T
 *
 * Delta T is supplied by this package's historical/future model. No daily EOP
 * or finals2000A data are bundled, so this is not a sub-millisecond DUT1 service.
 */
export function utcToUt1(jdUTC) {
  if (!Number.isFinite(jdUTC)) throw new TypeError('jdUTC must be finite');
  if (jdUTC < UTC_HISTORY_START_JD) return jdUTC;
  return ttToUt1(utcToTt(jdUTC));
}

/** Reverse utcToUt1() using the bundled Delta-T and TAI-UTC histories. */
export function ut1ToUtc(jdUT1) {
  if (!Number.isFinite(jdUT1)) throw new TypeError('jdUT1 must be finite');
  if (jdUT1 < UTC_HISTORY_START_JD) return jdUT1;
  return ttToUtc(ut1ToTt(jdUT1));
}

/**
 * Minimal astronomical instant for the lite runtime. Civil UTC is converted
 * through the bundled TAI-UTC history; UT1 is estimated with Delta T.
 */
export class JulianTime {
  constructor(value) {
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new TypeError('jdUT1 must be finite');
      this.jdUT1 = value;
      this.deltaTSeconds = deltaTSecondsFromUt1(value);
      this.jdTT = ut1ToTt(value, this.deltaTSeconds);
    } else {
      if (!value || ![value.jdUT1, value.jdTT, value.deltaTSeconds].every(Number.isFinite)) {
        throw new TypeError('time must contain finite jdTT, jdUT1 and deltaTSeconds');
      }
      const { jdTT, jdUT1, deltaTSeconds } = value;
      const roundoff = 2 * Number.EPSILON * Math.max(1, Math.abs(jdTT), Math.abs(jdUT1));
      if (Math.abs(jdTT - ut1ToTt(jdUT1, deltaTSeconds)) > roundoff) {
        throw new RangeError('TT, UT1 and deltaTSeconds must describe the same instant');
      }
      this.jdTT = jdTT;
      this.jdUT1 = jdUT1;
      this.deltaTSeconds = deltaTSeconds;
    }
    this.jdUTC = ttToUtc(this.jdTT);
    Object.freeze(this);
  }

  static fromUT1(jdUT1) {
    return new JulianTime(jdUT1);
  }

  static fromTT(jdTT) {
    if (!Number.isFinite(jdTT)) throw new TypeError('jdTT must be finite');
    const deltaTSeconds = deltaTSecondsFromTt(jdTT);
    // Keep the supplied TT root exactly; do not round-trip through UT1.
    return new JulianTime({ jdTT, jdUT1: ttToUt1(jdTT, deltaTSeconds), deltaTSeconds });
  }

  static fromUTC(jdUTC) {
    if (!Number.isFinite(jdUTC)) throw new TypeError('jdUTC must be finite');
    if (jdUTC < UTC_HISTORY_START_JD) return new JulianTime(jdUTC);
    const jdTT = utcToTt(jdUTC);
    const deltaTSeconds = deltaTSecondsFromTt(jdTT);
    return new JulianTime({ jdTT, jdUT1: ttToUt1(jdTT, deltaTSeconds), deltaTSeconds });
  }

  static fromUnixMilliseconds(unixMilliseconds) {
    if (!Number.isFinite(unixMilliseconds)) throw new TypeError('Unix milliseconds must be finite');
    return JulianTime.fromUTC(UNIX_EPOCH_JD + unixMilliseconds / MILLISECONDS_PER_DAY);
  }

  /** Convert through Date.getTime(); no calendar-field reconstruction is used. */
  static fromDate(date) {
    if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
      throw new TypeError('date must be a valid JavaScript Date');
    }
    return JulianTime.fromUnixMilliseconds(date.getTime());
  }

  toUnixMilliseconds() {
    return (this.jdUTC - UNIX_EPOCH_JD) * MILLISECONDS_PER_DAY;
  }

  toDate() {
    const date = new Date(this.toUnixMilliseconds());
    if (!Number.isFinite(date.getTime())) throw new RangeError('time is outside the JavaScript Date range');
    return date;
  }

  toZonedTime(offsetMinutes) {
    return ZonedTime.fromJulianTime(this, offsetMinutes);
  }

  toJSON() {
    return {
      jdUT1: this.jdUT1,
      jdTT: this.jdTT,
      jdUTC: this.jdUTC,
      deltaTSeconds: this.deltaTSeconds,
    };
  }
}

function validateOffsetMinutes(offsetMinutes) {
  if (!Number.isInteger(offsetMinutes) || Math.abs(offsetMinutes) > 14 * 60) {
    throw new RangeError('offsetMinutes must be an integer within ±14 hours');
  }
}

function validateZonedFields(fields) {
  const integers = ['year', 'month', 'day', 'hour', 'minute'];
  if (!integers.every(name => Number.isInteger(fields[name])) || !Number.isFinite(fields.second)) {
    throw new TypeError('zoned calendar fields must be finite integers except second');
  }
  if (fields.month < 1 || fields.month > 12 || fields.day < 1 || fields.day > 31
    || fields.hour < 0 || fields.hour > 23 || fields.minute < 0 || fields.minute > 59
    || fields.second < 0 || fields.second >= 60) {
    throw new RangeError('zoned calendar field is outside its valid range');
  }
  // Validate the civil date at noon.  Checking the original clock fields
  // component-by-component is unsafe because a scalar JD can round an exact
  // 14:30 to 14:29:59.999986 near modern epochs.
  const dateProbeJd = julianDay({ ...fields, hour: 12, minute: 0, second: 0 });
  const roundtrip = calendarDateFromJulianDay(dateProbeJd);
  if (roundtrip.year !== fields.year || roundtrip.month !== fields.month
    || roundtrip.day !== fields.day) {
    throw new RangeError('invalid date in the hybrid Julian/Gregorian calendar');
  }
}

/** Civil wall time with a mandatory fixed UTC offset. */
export class ZonedTime {
  constructor({ year, month, day, hour = 0, minute = 0, second = 0, offsetMinutes }) {
    validateOffsetMinutes(offsetMinutes);
    const fields = { year, month, day, hour, minute, second };
    validateZonedFields(fields);
    Object.assign(this, fields, { offsetMinutes });
    Object.freeze(this);
  }

  static fromJulianTime(time, offsetMinutes) {
    validateOffsetMinutes(offsetMinutes);
    const jdUTC = time instanceof JulianTime
      ? time.jdUTC
      : JulianTime.fromUT1(asUt1JulianDay(time)).jdUTC;
    const fields = calendarDateFromJulianDay(jdUTC + offsetMinutes / 1440);
    return new ZonedTime({ ...fields, offsetMinutes });
  }

  /** Date is an instant; offset is required only to choose its wall-clock representation. */
  static fromDate(date, offsetMinutes) {
    return JulianTime.fromDate(date).toZonedTime(offsetMinutes);
  }

  toJulianTime() {
    const localJd = julianDay(this);
    return JulianTime.fromUTC(localJd - this.offsetMinutes / 1440);
  }

  /** Display the same physical instant with another fixed UTC offset. */
  toZonedTime(offsetMinutes) {
    return ZonedTime.fromJulianTime(this.toJulianTime(), offsetMinutes);
  }

  /** Display the same physical instant at UTC+00:00. */
  toUtc() {
    return this.toZonedTime(0);
  }

  toDate() {
    return this.toJulianTime().toDate();
  }

  toJSON() {
    return {
      year: this.year,
      month: this.month,
      day: this.day,
      hour: this.hour,
      minute: this.minute,
      second: this.second,
      offsetMinutes: this.offsetMinutes,
    };
  }
}

/** Accept a numeric UT1 JD or this library's JulianTime. */
export function asUt1JulianDay(value) {
  const jdUT1 = value instanceof JulianTime ? value.jdUT1 : value;
  if (!Number.isFinite(jdUT1)) throw new TypeError('value must be a UT1 Julian Day or JulianTime');
  return jdUT1;
}

export const TIME_INFO = Object.freeze({
  unixEpochJd: UNIX_EPOCH_JD,
  utcConvention: 'TAI-UTC history from 1960; earlier civil times use UTC≈UT1',
  civilCalendar: 'hybrid Julian/Gregorian, switch at 1582-10-15',
});

export const LEAP_SECOND_INFO = Object.freeze({
  utcHistoryStart: '1960-01-01',
  leapSecondEraStart: '1972-01-01',
  latestOffsetStart: '2017-01-01',
  latestTaiMinusUtcSeconds: 37,
  bulletin: 'IERS Bulletin C 72',
  tableExpires: '2027-06-28',
  preUtcFallback: 'UTC≈UT1',
});

export const DELTA_T_INFO = Object.freeze({
  s15StartYear: S15_START_YEAR,
  earlyJoinStartYear: EARLY_JOIN_START_YEAR,
  earlyJoin: 'cubic Hermite, value and first derivative continuous',
  annualStartYear: ANNUAL_START_YEAR,
  annualEndYear: ANNUAL_END_YEAR,
  futureFormulaStartYear: FUTURE_END_YEAR,
  futureModel: '200-year Hermite bridge to anchored 1500 / 18.613-year cycles',
  annualInterpolation: 'Catmull-Rom cubic Hermite',
});
