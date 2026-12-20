export interface CivilDate {
  year: number;
  month: number;
  day: number;
}

export interface CivilDateTime extends CivilDate {
  hour: number;
  minute: number;
  second: number;
}

export interface CalendarInput extends CivilDate {
  hour?: number;
  minute?: number;
  second?: number;
}

export interface ZonedTimeInput extends CalendarInput {
  offsetMinutes: number;
}

export type Ut1Input = number | JulianTime;

/** A physical instant expressed in TT and UT1, with TT − UT1 in seconds. */
export interface AstroTime {
  readonly jdTT: number;
  readonly jdUT1: number;
  readonly deltaTSeconds: number;
}

export interface JulianTimeJSON extends AstroTime {
  readonly jdUTC: number;
}

export function deltaTSeconds(decimalYear: number): number;
export function julianDay(fields: CalendarInput): number;
export function calendarDateFromJulianDay(jd: number): CivilDateTime;
export function decimalYearFromJulianDay(jd: number): number;
export function deltaTSecondsFromUt1(jdUT1: number): number;
export function deltaTSecondsFromTt(jdTT: number): number;
/** Converts TT to estimated UT1 with TT − UT1 = ΔT. */
export function ttToUt1(jdTT: number, deltaT?: number): number;
/** Converts UT1 to TT with TT − UT1 = ΔT. */
export function ut1ToTt(jdUT1: number, deltaT?: number): number;
/** Returns TAI − UTC in seconds, or null before standardized UTC history begins. */
export function taiMinusUtcSeconds(jdUTC: number): number | null;
/** Uses historical TAI-UTC since 1960; earlier dates use the UTC≈UT1 fallback. */
export function utcToTt(jdUTC: number): number;
/** Reverses utcToTt; Date cannot represent the leap-second label 23:59:60. */
export function ttToUtc(jdTT: number): number;
/** Uses UT1 = UTC + (TAI-UTC) + 32.184s - Delta T; no daily EOP is bundled. */
export function utcToUt1(jdUTC: number): number;
/** Reverses utcToUt1 with the same TAI-UTC history and Delta-T model. */
export function ut1ToUtc(jdUT1: number): number;

export class JulianTime implements AstroTime {
  /** Numeric inputs are UT1 JD; AstroTime inputs restore an existing instant. */
  constructor(time: number | AstroTime);
  readonly jdUT1: number;
  readonly jdTT: number;
  /** UTC Julian Day; before 1960 this follows the documented UTC≈UT1 fallback. */
  readonly jdUTC: number;
  readonly deltaTSeconds: number;
  static fromUT1(jdUT1: number): JulianTime;
  static fromTT(jdTT: number): JulianTime;
  /** Constructs an instant from a civil UTC Julian Day. */
  static fromUTC(jdUTC: number): JulianTime;
  static fromUnixMilliseconds(unixMilliseconds: number): JulianTime;
  static fromDate(date: Date): JulianTime;
  toUnixMilliseconds(): number;
  toDate(): Date;
  toZonedTime(offsetMinutes: number): ZonedTime;
  toJSON(): JulianTimeJSON;
}

export class ZonedTime implements CivilDateTime {
  constructor(fields: ZonedTimeInput);
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly offsetMinutes: number;
  static fromJulianTime(time: Ut1Input, offsetMinutes: number): ZonedTime;
  static fromDate(date: Date, offsetMinutes: number): ZonedTime;
  toJulianTime(): JulianTime;
  /** Display the same physical instant with another fixed UTC offset. */
  toZonedTime(offsetMinutes: number): ZonedTime;
  /** Display the same physical instant at UTC+00:00. */
  toUtc(): ZonedTime;
  toDate(): Date;
  toJSON(): CivilDateTime & { offsetMinutes: number };
}

export function asUt1JulianDay(value: Ut1Input): number;

export const TIME_INFO: Readonly<{
  unixEpochJd: number;
  utcConvention: string;
  civilCalendar: string;
}>;

export const LEAP_SECOND_INFO: Readonly<{
  utcHistoryStart: string;
  leapSecondEraStart: string;
  latestOffsetStart: string;
  latestTaiMinusUtcSeconds: number;
  bulletin: string;
  tableExpires: string;
  preUtcFallback: string;
}>;

export const DELTA_T_INFO: Readonly<{
  s15StartYear: number;
  earlyJoinStartYear: number;
  earlyJoin: string;
  annualStartYear: number;
  annualEndYear: number;
  futureFormulaStartYear: number;
  futureModel: string;
  annualInterpolation: string;
}>;
