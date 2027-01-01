import type { EphemerisVector3 } from './ephemeris.js';
import type { Accuracy } from './accuracy.js';
/** Pluto uses a coarse fallback outside the recommended 1600..2200 interval. */
export type SkyBody = 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'pluto';
export type SkyFrame = 'j2000' | 'mean-of-date' | 'true-of-date';
export interface ApparentOptions {
  /** Ephemeris model tier for this call; omitted means accurate. */
  accuracy?: Accuracy;
  frame?: SkyFrame;
  lightTime?: boolean;
  aberration?: boolean;
  solarDeflection?: boolean;
}
export interface ApparentPosition {
  body: SkyBody;
  jdTT: number;
  frame: SkyFrame;
  longitudeDeg: number;
  latitudeDeg: number;
  distanceAu: number;
  rightAscensionDeg: number;
  declinationDeg: number;
  lightTimeDays: number;
  eclipticPositionAu: EphemerisVector3;
  equatorialPositionAu: EphemerisVector3;
}
export interface ApparentState extends ApparentPosition {
  longitudeSpeedDegPerDay: number;
  latitudeSpeedDegPerDay: number;
  rightAscensionSpeedDegPerDay: number;
  declinationSpeedDegPerDay: number;
  distanceSpeedAuPerDay: number;
  eclipticVelocityAuPerDay: EphemerisVector3;
  equatorialVelocityAuPerDay: EphemerisVector3;
}
export const SKY_BODIES: readonly SkyBody[];
export const SKY_FRAME: Readonly<{ J2000: 'j2000'; MEAN_OF_DATE: 'mean-of-date'; TRUE_OF_DATE: 'true-of-date' }>;
export const LIGHT_TIME_DAYS_PER_AU: number;
export const APPARENT_MODEL_INFO: Readonly<Record<string, string | boolean>>;
/** Input JD(TT), output degrees and AU, true equinox of date by default. */
export function apparentBodyPosition(body: SkyBody, jdTT: number, options?: ApparentOptions): ApparentPosition;
export function apparentBodyState(body: SkyBody, jdTT: number, options?: ApparentOptions): ApparentState;
export interface HeliocentricState {
  position: EphemerisVector3;
  velocity: EphemerisVector3;
}
export type HeliocentricStateEvaluator<T extends string = string> =
  (body: T, jdTT: number, accuracy: Accuracy) => HeliocentricState;
export type GenericApparentPosition<T extends string> = Omit<ApparentPosition, 'body'> & { body: T };
export type GenericApparentState<T extends string> = Omit<ApparentState, 'body'> & { body: T };
/** Builds the standard apparent-position pipeline around a heliocentric state source. */
export function createApparentEvaluator<T extends string>(
  evaluator: HeliocentricStateEvaluator<T>,
  validateBody?: (body: T) => void,
): {
  apparentGeometry(body: T, jdTT: number, options?: ApparentOptions): unknown;
  apparentBodyPosition(body: T, jdTT: number, options?: ApparentOptions): GenericApparentPosition<T>;
  apparentBodyState(body: T, jdTT: number, options?: ApparentOptions): GenericApparentState<T>;
};
/** GAST in degrees. Input JD(UT1); optional explicit JD(TT). */
export function greenwichSiderealTime(jdUT1: number, jdTT?: number): number;
