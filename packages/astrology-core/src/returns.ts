import { apparentBodyPosition, apparentBodyState } from 'js-ephemeris-lite/apparent';
import type { Accuracy } from 'js-ephemeris-lite/accuracy';
import { searchAngleCrossings } from 'js-ephemeris-lite/event-search';
import { JulianTime } from 'js-ephemeris-lite/time';
import { toSiderealVector, type SiderealZodiac } from './index.js';
import { calculateWesternChart, type WesternChart, type WesternChartInput } from './chart.js';

const TROPICAL_YEAR_DAYS = 365.242189;
const DEFAULT_TOLERANCE_SECONDS = 0.05;
const MAX_BRACKET_DAYS = 32;

export interface SolarReturnTimeInput {
  natalTime: JulianTime;
  targetYear: number;
  /** Fixed offset used only to map the natal instant to its civil anniversary year. */
  calendarOffsetMinutes?: number;
  accuracy?: Accuracy;
  zodiac?: 'tropical' | SiderealZodiac;
  toleranceSeconds?: number;
}

export interface SolarReturnTimeResult {
  targetYear: number;
  time: JulianTime;
  natalLongitudeDeg: number;
  returnLongitudeDeg: number;
  errorArcSeconds: number;
  zodiac: 'tropical' | SiderealZodiac;
}

export interface SolarReturnChartInput extends Omit<WesternChartInput, 'time'> {
  natalTime: JulianTime;
  targetYear: number;
  /** Fixed offset used only to map the natal instant to its civil anniversary year. */
  calendarOffsetMinutes?: number;
  toleranceSeconds?: number;
}

export interface SolarReturnChart extends SolarReturnTimeResult {
  chart: WesternChart;
}

const normDeg = (value: number) => ((value % 360) + 360) % 360;
const signedDeg = (value: number) => {
  const normalized = normDeg(value);
  return normalized >= 180 ? normalized - 360 : normalized;
};

function siderealLongitude(jdTT: number, zodiac: SiderealZodiac, accuracy?: Accuracy): number {
  const position = apparentBodyPosition('sun', jdTT, { accuracy, frame: 'j2000' });
  const vector = toSiderealVector(position.eclipticPositionAu, zodiac, jdTT);
  return normDeg(Math.atan2(vector[1], vector[0]) * 180 / Math.PI);
}

/** Returns the apparent geocentric solar longitude in the requested zodiac. */
function solarLongitude(jdTT: number, zodiac: 'tropical' | SiderealZodiac, accuracy?: Accuracy): number {
  return zodiac === 'tropical'
    ? apparentBodyState('sun', jdTT, { accuracy, frame: 'true-of-date' }).longitudeDeg
    : siderealLongitude(jdTT, zodiac, accuracy);
}

function validateInput(input: SolarReturnTimeInput) {
  if (!(input.natalTime instanceof JulianTime)) throw new TypeError('natalTime must be a JulianTime');
  if (!Number.isInteger(input.targetYear)) throw new RangeError('targetYear must be an integer');
  const offset = input.calendarOffsetMinutes ?? 0;
  if (!Number.isInteger(offset) || Math.abs(offset) > 24 * 60) {
    throw new RangeError('calendarOffsetMinutes must be an integer within plus or minus 24 hours');
  }
  const tolerance = input.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
  if (!Number.isFinite(tolerance) || tolerance <= 0 || tolerance > 60) {
    throw new RangeError('toleranceSeconds must be finite and between 0 and 60');
  }
  return { offset, tolerance };
}

/**
 * Finds the instant when the apparent Sun returns to its natal longitude.
 * The target year is mapped using the natal fixed offset; the search itself is
 * performed in UT1/TT and is independent of the return-chart location.
 */
export function findSolarReturnTime(input: Readonly<SolarReturnTimeInput>): Readonly<SolarReturnTimeResult> {
  const { offset, tolerance } = validateInput(input);
  const zodiac = input.zodiac ?? 'tropical';
  const natalYear = input.natalTime.toZonedTime(offset).year;
  const estimate = input.natalTime.jdUT1 + (input.targetYear - natalYear) * TROPICAL_YEAR_DAYS;
  const natalLongitudeDeg = solarLongitude(input.natalTime.jdTT, zodiac, input.accuracy);
  const errorAt = (jdUT1: number) => {
    const time = JulianTime.fromUT1(jdUT1);
    return signedDeg(solarLongitude(time.jdTT, zodiac, input.accuracy) - natalLongitudeDeg);
  };

  let radius = 4;
  let lower = estimate - radius, upper = estimate + radius;
  let lowerError = errorAt(lower), upperError = errorAt(upper);
  while (Math.sign(lowerError) === Math.sign(upperError) && radius < MAX_BRACKET_DAYS) {
    radius *= 2;
    lower = estimate - radius;
    upper = estimate + radius;
    lowerError = errorAt(lower);
    upperError = errorAt(upper);
  }
  if (Math.sign(lowerError) === Math.sign(upperError)) {
    throw new RangeError(`solar return could not be bracketed around target year ${input.targetYear}`);
  }

  let middle = estimate;
  for (let iteration = 0; iteration < 80; iteration += 1) {
    middle = (lower + upper) / 2;
    const middleError = errorAt(middle);
    if (Math.abs(middleError) < 1e-11 || (upper - lower) * 86400 <= tolerance) break;
    if (Math.sign(lowerError) === Math.sign(middleError)) {
      lower = middle;
      lowerError = middleError;
    } else {
      upper = middle;
      upperError = middleError;
    }
  }

  const time = JulianTime.fromUT1(middle);
  const returnLongitudeDeg = solarLongitude(time.jdTT, zodiac, input.accuracy);
  return Object.freeze({
    targetYear: input.targetYear,
    time,
    natalLongitudeDeg,
    returnLongitudeDeg,
    errorArcSeconds: Math.abs(signedDeg(returnLongitudeDeg - natalLongitudeDeg)) * 3600,
    zodiac,
  });
}

/** Calculates a relocated solar-return chart after solving the return instant. */
export function calculateSolarReturn(input: Readonly<SolarReturnChartInput>): Readonly<SolarReturnChart> {
  const { natalTime, targetYear, calendarOffsetMinutes, toleranceSeconds, ...chartInput } = input;
  const result = findSolarReturnTime({
    natalTime, targetYear, calendarOffsetMinutes, toleranceSeconds,
    accuracy: chartInput.accuracy, zodiac: chartInput.zodiac,
  });
  const chart = calculateWesternChart({ ...chartInput, time: result.time });
  return Object.freeze({ ...result, chart });
}

export interface LunarReturnInput {
  natalTime: JulianTime;
  /** Search forward from this instant, inclusive. */
  startTime: JulianTime;
  accuracy?: Accuracy;
  zodiac?: 'tropical' | SiderealZodiac;
}

export function findLunarReturnTime(input: LunarReturnInput) {
  const zodiac = input.zodiac ?? 'tropical';
  function longitude(jdTT: number) {
    if (zodiac === 'tropical') return apparentBodyPosition('moon', jdTT,
      { accuracy: input.accuracy, frame: 'true-of-date' }).longitudeDeg;
    const position = apparentBodyPosition('moon', jdTT, { accuracy: input.accuracy, frame: 'j2000' });
    const [x, y] = toSiderealVector(position.eclipticPositionAu, zodiac, jdTT);
    return normDeg(Math.atan2(y, x) * 180 / Math.PI);
  }
  const start = input.startTime.jdTT, natalLongitudeDeg = longitude(input.natalTime.jdTT);
  const [root] = searchAngleCrossings(longitude, natalLongitudeDeg, start, start + 32,
    { stepDays: 1, toleranceDays: 1e-8 });
  if (!root) throw new RangeError('no lunar return within 32 days');
  const returnLongitudeDeg = longitude(root.time);
  return { time: JulianTime.fromTT(root.time), zodiac, natalLongitudeDeg, returnLongitudeDeg,
    errorArcSeconds: Math.abs(signedDeg(returnLongitudeDeg - natalLongitudeDeg)) * 3600 };
}

export function calculateLunarReturn(input: LunarReturnInput & Omit<WesternChartInput, 'time'>) {
  const { natalTime, startTime, ...options } = input;
  const result = findLunarReturnTime(input);
  return { ...result, chart: calculateWesternChart({ ...options, time: result.time }) };
}
