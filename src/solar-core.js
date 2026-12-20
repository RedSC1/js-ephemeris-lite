import {
  ARCSEC_TO_RAD,
  iau2000bNutation,
  meanEclipticOfDateMatrixState,
} from './coordinates.js';
import { earthState } from './sun-moon-ephemeris.js';
import { earthRotationAngle, meanEquationOfOrigins, apparentEquationOfOrigins } from './earth-orientation.js';

const TWO_PI = 2 * Math.PI;

export function normalizeRadians(value) {
  return ((value % TWO_PI) + TWO_PI) % TWO_PI;
}

export function normalizeSignedRadians(value) {
  const normalized = normalizeRadians(value + Math.PI) - Math.PI;
  return normalized === -Math.PI ? Math.PI : normalized;
}

function transform(matrix, vector) {
  return matrix.map(row => row.reduce((sum, value, index) => sum + value * vector[index], 0));
}

export function greenwichMeanSiderealTimeRadians(jdUT1, jdTT) {
  return normalizeRadians(earthRotationAngle(jdUT1) - meanEquationOfOrigins(jdTT));
}

export function greenwichApparentSiderealTimeRadians(jdUT1, jdTT, nutation) {
  return normalizeRadians(earthRotationAngle(jdUT1) - apparentEquationOfOrigins(jdTT, nutation));
}

/** Shared apparent geocentric Sun used by solar time and visibility. */
export function apparentSunEquatorial(jdTT) {
  const earth = earthState(jdTT);
  const meanDate = transform(
    meanEclipticOfDateMatrixState(jdTT).matrix,
    earth.position.map(value => -value),
  );
  const distance = Math.hypot(...meanDate);
  const latitude = Math.asin(Math.max(-1, Math.min(1, meanDate[2] / distance)));
  const geometricLongitude = Math.atan2(meanDate[1], meanDate[0]);
  const nutation = iau2000bNutation(jdTT);
  const longitude = geometricLongitude - 20.4898 * ARCSEC_TO_RAD / distance + nutation.dpsi;
  const cosLat = Math.cos(latitude);
  const cosLon = Math.cos(longitude);
  const sinLon = Math.sin(longitude);
  const cosEps = Math.cos(nutation.trueObliquity);
  const sinEps = Math.sin(nutation.trueObliquity);
  return {
    position: [
      distance * cosLat * cosLon,
      distance * (cosLat * sinLon * cosEps - Math.sin(latitude) * sinEps),
      distance * (cosLat * sinLon * sinEps + Math.sin(latitude) * cosEps),
    ],
    nutation,
  };
}
