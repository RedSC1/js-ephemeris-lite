import type { Accuracy } from 'js-ephemeris-lite/accuracy';
import { iau2000bNutation, meanEclipticOfDateMatrix } from 'js-ephemeris-lite/coordinates';
import { moonGeocentricState } from 'js-ephemeris-lite/ephemeris';

const ARCSEC_TO_RAD = Math.PI / 648000;
const RAD = 180 / Math.PI;
const J2000 = 2451545;
const CENTURY_DAYS = 36525;
const MEAN_LUNAR_INCLINATION = 5.145396 * Math.PI / 180;

export const LUNAR_POINTS = Object.freeze(['mean-node', 'true-node', 'mean-lilith',
  'mean-descending-node', 'true-descending-node', 'osculating-lilith'] as const);
export type LunarPoint = typeof LUNAR_POINTS[number];

export interface LunarPointState {
  id: LunarPoint;
  longitudeDeg: number;
  latitudeDeg: number;
  longitudeSpeedDegPerDay: number;
  latitudeSpeedDegPerDay: number;
}

function normRad(value: number): number {
  const twoPi = 2 * Math.PI;
  return ((value % twoPi) + twoPi) % twoPi;
}

function signedDeg(value: number): number {
  const normalized = ((value % 360) + 360) % 360;
  return normalized >= 180 ? normalized - 360 : normalized;
}

function argument(jdTT: number, coefficients: readonly number[]): number {
  const t = (jdTT - J2000) / CENTURY_DAYS;
  let value = 0;
  for (let index = coefficients.length - 1; index >= 0; index -= 1) value = value * t + coefficients[index];
  return normRad(value * ARCSEC_TO_RAD);
}

function transform(matrix: readonly (readonly number[])[], vector: readonly number[]): [number, number, number] {
  return matrix.map(row => row[0] * vector[0] + row[1] * vector[1] + row[2] * vector[2]) as [number, number, number];
}

function cross(a: readonly number[], b: readonly number[]): [number, number, number] {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function spherical(vector: readonly number[]) {
  return {
    longitudeDeg: normRad(Math.atan2(vector[1], vector[0])) * RAD,
    latitudeDeg: Math.atan2(vector[2], Math.hypot(vector[0], vector[1])) * RAD,
  };
}

function position(point: LunarPoint, jdTT: number, accuracy: Accuracy) {
  const nutation = iau2000bNutation(jdTT);
  const descending = point === 'mean-descending-node' || point === 'true-descending-node';
  const offset = nutation.dpsi + (descending ? Math.PI : 0);
  if (point === 'mean-node' || point === 'mean-descending-node') {
    const node = argument(jdTT, [450160.398036, -6962890.5431, 7.4722, 0.007702, -0.00005939]);
    return { longitudeDeg: normRad(node + offset) * RAD, latitudeDeg: 0 };
  }
  if (point !== 'mean-lilith') {
    return osculatingDirection(point, jdTT, moonGeocentricState(jdTT, accuracy));
  }
  const result = spherical(meanApogeeDirection(jdTT));
  return { ...result, longitudeDeg: ((result.longitudeDeg + nutation.dpsi * RAD) % 360 + 360) % 360 };
}

// Internal comparison using identical J2000 ecliptic states in km and km/day.
export function osculatingDirection(point: 'true-node' | 'true-descending-node' | 'osculating-lilith',
  jdTT: number, moon: { position: readonly number[]; velocity: readonly number[] }) {
  const offset = iau2000bNutation(jdTT).dpsi + (point === 'true-descending-node' ? Math.PI : 0);
  const matrix = meanEclipticOfDateMatrix(jdTT);
  const r = transform(matrix, moon.position), v = transform(matrix, moon.velocity);
  const h = cross(r, v);
  if (point === 'osculating-lilith') {
    // Moon state uses km and km/day. Apogee points opposite the eccentricity vector.
    const mu = (398600.43550702266 + 4902.8001184575496) * 86400 ** 2;
    const radius = Math.hypot(...r);
    const direction = cross(v, h).map((component, i) => r[i] / radius - component / mu);
    if (!(Math.hypot(...direction) > 1e-12)) throw new RangeError('undefined lunar apogee');
    const result = spherical(direction);
    return { ...result, longitudeDeg: normRad(result.longitudeDeg / RAD + offset) * RAD };
  }
  return { longitudeDeg: normRad(Math.atan2(h[0], -h[1]) + offset) * RAD, latitudeDeg: 0 };
}

export function meanApogeeDirection(jdTT: number) {
  const anomaly = argument(jdTT, [485868.249036, 1717915923.2178, 31.8792, 0.051635, -0.00024470]);
  const latitudeArgument = argument(jdTT, [335779.526232, 1739527262.8478, -12.7512, -0.001037, 0.00000417]);
  const node = argument(jdTT, [450160.398036, -6962890.5431, 7.4722, 0.007702, -0.00005939]);
  const u = normRad(latitudeArgument - anomaly + Math.PI);
  const ci = Math.cos(MEAN_LUNAR_INCLINATION), si = Math.sin(MEAN_LUNAR_INCLINATION);
  const vector = [
    Math.cos(node) * Math.cos(u) - Math.sin(node) * Math.sin(u) * ci,
    Math.sin(node) * Math.cos(u) + Math.cos(node) * Math.sin(u) * ci,
    Math.sin(u) * si,
  ];
  return vector;
}

export function lunarPointState(point: LunarPoint, jdTT: number, accuracy: Accuracy = 'accurate'): LunarPointState {
  if (!LUNAR_POINTS.includes(point)) throw new RangeError(`unknown lunar point: ${point}`);
  if (!Number.isFinite(jdTT)) throw new TypeError('jdTT must be finite');
  const step = 0.0005;
  const current = position(point, jdTT, accuracy);
  const before = position(point, jdTT - step, accuracy), after = position(point, jdTT + step, accuracy);
  return Object.freeze({
    id: point,
    ...current,
    longitudeSpeedDegPerDay: signedDeg(after.longitudeDeg - before.longitudeDeg) / (2 * step),
    latitudeSpeedDegPerDay: (after.latitudeDeg - before.latitudeDeg) / (2 * step),
  });
}
