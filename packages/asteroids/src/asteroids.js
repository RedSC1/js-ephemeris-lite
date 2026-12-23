import { asteroidOrbitalRadius, asteroidTrueAnomaly } from './asteroid-kepler.js';
import { decodeTable, STABLE_RECORD, CENTAUR_RECORD } from './codec.js';
import ceresTable from './generated/ceres.js';
import pallasTable from './generated/pallas.js';
import junoTable from './generated/juno.js';
import vestaTable from './generated/vesta.js';
import erosTable from './generated/eros.js';
import lilith1181Table from './generated/lilith_1181.js';
import chironTable from './generated/chiron.js';
import pholusTable from './generated/pholus.js';
import nessusTable from './generated/nessus.js';
import { icrfEquatorialToJ2000Ecliptic } from 'js-ephemeris-lite/coordinates';
import { earthHeliocentricPosition } from 'js-ephemeris-lite/sun-moon';

const J2000 = 2451545;
const JULIAN_YEAR_DAYS = 365.25;
const START_YEAR = -3000;
const END_YEAR = 3000;
const SEGMENT_YEARS = 600;
const SEGMENTS_PER_BODY = 10;
const STABLE_BLEND_YEARS = 5;
const FREQUENCY_COUNT = 64;
const ELEMENT_COUNT = 6;
const SECULAR_COUNT = 6;
const AMPLITUDE_DEGREE = 2;
const CENTAUR_START_JD = 625295;
const CENTAUR_TICK_DAYS = 0.125 * JULIAN_YEAR_DAYS;
const CENTAUR_TICK_COUNT = 48000;
const CENTAUR_BLEND_FRACTION = 0.2;

export const ASTEROID = Object.freeze({
  CERES: 'ceres',
  PALLAS: 'pallas',
  JUNO: 'juno',
  VESTA: 'vesta',
  EROS: 'eros',
  LILITH_1181: 'lilith_1181',
  CHIRON: 'chiron',
  PHOLUS: 'pholus',
  NESSUS: 'nessus',
});

function checkedJulianDay(jdTT) {
  if (!Number.isFinite(jdTT)) throw new TypeError('jdTT must be finite');
  const year = 2000 + (jdTT - J2000) / JULIAN_YEAR_DAYS;
  if (year < START_YEAR || year > END_YEAR) {
    throw new RangeError(`asteroid model supports years ${START_YEAR} through ${END_YEAR}`);
  }
  return year;
}

function coefficient(view, base, row, element) {
  const offset = base + 16 + FREQUENCY_COUNT * 4 + (row * ELEMENT_COUNT + element) * 4;
  return view.getFloat32(offset, true);
}

function evaluateSegmentElements(view, segmentIndex, jdTT) {
  const base = segmentIndex * STABLE_RECORD;
  const epoch = view.getFloat64(base, true);
  const halfSpan = view.getFloat64(base + 8, true);
  const normalized = (jdTT - epoch) / halfSpan;
  const years = (jdTT - epoch) / JULIAN_YEAR_DAYS;
  const elements = [0, 0, 0, 0, 0, 0];

  let power = 1;
  for (let row = 0; row < SECULAR_COUNT; row++) {
    for (let element = 0; element < ELEMENT_COUNT; element++) {
      elements[element] += power * coefficient(view, base, row, element);
    }
    power *= normalized;
  }

  let envelope = 1;
  for (let degree = 0; degree <= AMPLITUDE_DEGREE; degree++) {
    const cosineRow = SECULAR_COUNT + degree * 2 * FREQUENCY_COUNT;
    const sineRow = cosineRow + FREQUENCY_COUNT;
    for (let frequencyIndex = 0; frequencyIndex < FREQUENCY_COUNT; frequencyIndex++) {
      const frequency = view.getFloat32(base + 16 + frequencyIndex * 4, true);
      const phase = 2 * Math.PI * years * frequency;
      const cosine = Math.cos(phase), sine = Math.sin(phase);
      for (let element = 0; element < ELEMENT_COUNT; element++) {
        elements[element] += envelope * (
          coefficient(view, base, cosineRow + frequencyIndex, element) * cosine
          + coefficient(view, base, sineRow + frequencyIndex, element) * sine
        );
      }
    }
    envelope *= normalized;
  }
  return elements;
}

function smootherstep(value) {
  const x = Math.max(0, Math.min(1, value));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function correctedBoundaryPosition(raw, ownAtBoundary, otherAtBoundary, distance, width) {
  const weight = 1 - smootherstep(distance / width);
  return raw.map((coordinate, index) => coordinate
    + weight * (otherAtBoundary[index] - ownAtBoundary[index]) / 2);
}

function stableIcrfPosition(view, jdTT, year) {
  const segmentIndex = Math.min(SEGMENTS_PER_BODY - 1, Math.max(
    0, Math.floor((year - START_YEAR) / SEGMENT_YEARS),
  ));
  const raw = elementsToPosition(evaluateSegmentElements(view, segmentIndex, jdTT));
  const segmentStartYear = START_YEAR + segmentIndex * SEGMENT_YEARS;
  const distanceFromStart = year - segmentStartYear;
  if (segmentIndex > 0 && distanceFromStart < STABLE_BLEND_YEARS) {
    const boundaryJd = J2000 + (segmentStartYear - 2000) * JULIAN_YEAR_DAYS;
    const own = elementsToPosition(evaluateSegmentElements(view, segmentIndex, boundaryJd));
    const other = elementsToPosition(evaluateSegmentElements(view, segmentIndex - 1, boundaryJd));
    return correctedBoundaryPosition(raw, own, other, distanceFromStart, STABLE_BLEND_YEARS);
  }
  const distanceFromEnd = segmentStartYear + SEGMENT_YEARS - year;
  if (segmentIndex + 1 < SEGMENTS_PER_BODY && distanceFromEnd < STABLE_BLEND_YEARS) {
    const boundaryJd = J2000
      + (segmentStartYear + SEGMENT_YEARS - 2000) * JULIAN_YEAR_DAYS;
    const own = elementsToPosition(evaluateSegmentElements(view, segmentIndex, boundaryJd));
    const other = elementsToPosition(evaluateSegmentElements(view, segmentIndex + 1, boundaryJd));
    return correctedBoundaryPosition(raw, own, other, distanceFromEnd, STABLE_BLEND_YEARS);
  }
  return raw;
}

function elementsToPosition(elements) {
  const [semiMajorAxis, eccentricity, inclination, ascendingNode, periapsis, meanAnomaly] = elements;
  const trueAnomaly = asteroidTrueAnomaly(meanAnomaly, eccentricity);
  const radius = asteroidOrbitalRadius(semiMajorAxis, eccentricity, trueAnomaly);
  const xOrbit = radius * Math.cos(trueAnomaly), yOrbit = radius * Math.sin(trueAnomaly);
  const cosineNode = Math.cos(ascendingNode), sineNode = Math.sin(ascendingNode);
  const cosineInclination = Math.cos(inclination), sineInclination = Math.sin(inclination);
  const cosinePeriapsis = Math.cos(periapsis), sinePeriapsis = Math.sin(periapsis);
  return [
    (cosineNode * cosinePeriapsis - sineNode * sinePeriapsis * cosineInclination) * xOrbit
      + (-cosineNode * sinePeriapsis - sineNode * cosinePeriapsis * cosineInclination) * yOrbit,
    (sineNode * cosinePeriapsis + cosineNode * sinePeriapsis * cosineInclination) * xOrbit
      + (-sineNode * sinePeriapsis + cosineNode * cosinePeriapsis * cosineInclination) * yOrbit,
    sinePeriapsis * sineInclination * xOrbit + cosinePeriapsis * sineInclination * yOrbit,
  ];
}

function centaurRecord(view, index) {
  const count = view.byteLength / CENTAUR_RECORD;
  const offset = index * CENTAUR_RECORD;
  const startTick = view.getUint16(offset, true);
  const endTick = index + 1 < count
    ? view.getUint16(offset + CENTAUR_RECORD, true)
    : CENTAUR_TICK_COUNT;
  return { index, offset, startTick, endTick };
}

function findCentaurRecord(view, jdTT) {
  const count = view.byteLength / CENTAUR_RECORD;
  const targetTick = (jdTT - CENTAUR_START_JD) / CENTAUR_TICK_DAYS;
  let low = 0, high = count;
  while (low + 1 < high) {
    const middle = (low + high) >>> 1;
    const tick = view.getUint16(middle * CENTAUR_RECORD, true);
    if (tick <= targetTick) low = middle;
    else high = middle;
  }
  return centaurRecord(view, low);
}

function centaurChebyshev(view, offset, x) {
  let b1 = 0, b2 = 0;
  for (let degree = 7; degree >= 1; degree--) {
    const coefficient = view.getFloat32(offset + degree * 4, true);
    const b0 = 2 * x * b1 - b2 + coefficient;
    b2 = b1;
    b1 = b0;
  }
  return x * b1 - b2 + view.getFloat32(offset, true);
}

function evaluateCentaurRecord(view, record, jdTT) {
  const { offset, startTick, endTick } = record;
  const start = CENTAUR_START_JD + startTick * CENTAUR_TICK_DAYS;
  const end = CENTAUR_START_JD + endTick * CENTAUR_TICK_DAYS;
  const x = (2 * jdTT - start - end) / (end - start);
  return [
    centaurChebyshev(view, offset + 2, x),
    centaurChebyshev(view, offset + 34, x),
    centaurChebyshev(view, offset + 66, x),
  ];
}

function correctCentaurBoundary(view, record, raw, adjacentIndex, boundaryTick, distance) {
  const adjacent = centaurRecord(view, adjacentIndex);
  const boundaryJd = CENTAUR_START_JD + boundaryTick * CENTAUR_TICK_DAYS;
  const own = evaluateCentaurRecord(view, record, boundaryJd);
  const other = evaluateCentaurRecord(view, adjacent, boundaryJd);
  const adjacentSpan = adjacent.endTick - adjacent.startTick;
  const ownSpan = record.endTick - record.startTick;
  const width = Math.min(ownSpan, adjacentSpan) * CENTAUR_TICK_DAYS * CENTAUR_BLEND_FRACTION;
  return correctedBoundaryPosition(raw, own, other, distance, width);
}

function centaurIcrfPosition(view, jdTT) {
  const record = findCentaurRecord(view, jdTT);
  const raw = evaluateCentaurRecord(view, record, jdTT);
  const count = view.byteLength / CENTAUR_RECORD;
  const start = CENTAUR_START_JD + record.startTick * CENTAUR_TICK_DAYS;
  const end = CENTAUR_START_JD + record.endTick * CENTAUR_TICK_DAYS;
  if (record.index > 0) {
    const adjacent = centaurRecord(view, record.index - 1);
    const width = Math.min(
      record.endTick - record.startTick, adjacent.endTick - adjacent.startTick,
    ) * CENTAUR_TICK_DAYS * CENTAUR_BLEND_FRACTION;
    if (jdTT - start < width) {
      return correctCentaurBoundary(
        view, record, raw, record.index - 1, record.startTick, jdTT - start,
      );
    }
  }
  if (record.index + 1 < count) {
    const adjacent = centaurRecord(view, record.index + 1);
    const width = Math.min(
      record.endTick - record.startTick, adjacent.endTick - adjacent.startTick,
    ) * CENTAUR_TICK_DAYS * CENTAUR_BLEND_FRACTION;
    if (end - jdTT < width) {
      return correctCentaurBoundary(
        view, record, raw, record.index + 1, record.endTick, end - jdTT,
      );
    }
  }
  return raw;
}

// Each named function captures just one table. The dynamic API reuses the
// same functions so alternating between APIs never decodes a table twice.
function heliocentric(table, evaluate, stable) {
  let view;
  return jdTT => {
    const year = checkedJulianDay(jdTT);
    view ??= decodeTable(table, stable);
    return icrfEquatorialToJ2000Ecliptic(evaluate(view, jdTT, year));
  };
}

function fromEarth(asteroid, jdTT, accuracy) {
  const earth = earthHeliocentricPosition(jdTT, accuracy);
  return asteroid.map((coordinate, index) => coordinate - earth[index]);
}

export const ceresHeliocentricPosition = /* @__PURE__ */ heliocentric(
  ceresTable, stableIcrfPosition, true,
);
export const ceresGeocentricPosition = (jdTT, accuracy = 'accurate') =>
  fromEarth(ceresHeliocentricPosition(jdTT), jdTT, accuracy);

export const pallasHeliocentricPosition = /* @__PURE__ */ heliocentric(
  pallasTable, stableIcrfPosition, true,
);
export const pallasGeocentricPosition = (jdTT, accuracy = 'accurate') =>
  fromEarth(pallasHeliocentricPosition(jdTT), jdTT, accuracy);

export const junoHeliocentricPosition = /* @__PURE__ */ heliocentric(
  junoTable, stableIcrfPosition, true,
);
export const junoGeocentricPosition = (jdTT, accuracy = 'accurate') =>
  fromEarth(junoHeliocentricPosition(jdTT), jdTT, accuracy);

export const vestaHeliocentricPosition = /* @__PURE__ */ heliocentric(
  vestaTable, stableIcrfPosition, true,
);
export const vestaGeocentricPosition = (jdTT, accuracy = 'accurate') =>
  fromEarth(vestaHeliocentricPosition(jdTT), jdTT, accuracy);

export const erosHeliocentricPosition = /* @__PURE__ */ heliocentric(
  erosTable, stableIcrfPosition, true,
);
export const erosGeocentricPosition = (jdTT, accuracy = 'accurate') =>
  fromEarth(erosHeliocentricPosition(jdTT), jdTT, accuracy);

export const lilith1181HeliocentricPosition = /* @__PURE__ */ heliocentric(
  lilith1181Table, stableIcrfPosition, true,
);
export const lilith1181GeocentricPosition = (jdTT, accuracy = 'accurate') =>
  fromEarth(lilith1181HeliocentricPosition(jdTT), jdTT, accuracy);

export const chironHeliocentricPosition = /* @__PURE__ */ heliocentric(
  chironTable, centaurIcrfPosition, false,
);
export const chironGeocentricPosition = (jdTT, accuracy = 'accurate') =>
  fromEarth(chironHeliocentricPosition(jdTT), jdTT, accuracy);

export const pholusHeliocentricPosition = /* @__PURE__ */ heliocentric(
  pholusTable, centaurIcrfPosition, false,
);
export const pholusGeocentricPosition = (jdTT, accuracy = 'accurate') =>
  fromEarth(pholusHeliocentricPosition(jdTT), jdTT, accuracy);

export const nessusHeliocentricPosition = /* @__PURE__ */ heliocentric(
  nessusTable, centaurIcrfPosition, false,
);
export const nessusGeocentricPosition = (jdTT, accuracy = 'accurate') =>
  fromEarth(nessusHeliocentricPosition(jdTT), jdTT, accuracy);

let positions;
function positionRegistry() {
  return positions ??= new Map([
    [ASTEROID.CERES, ceresHeliocentricPosition],
    [ASTEROID.PALLAS, pallasHeliocentricPosition],
    [ASTEROID.JUNO, junoHeliocentricPosition],
    [ASTEROID.VESTA, vestaHeliocentricPosition],
    [ASTEROID.EROS, erosHeliocentricPosition],
    [ASTEROID.LILITH_1181, lilith1181HeliocentricPosition],
    [ASTEROID.CHIRON, chironHeliocentricPosition],
    [ASTEROID.PHOLUS, pholusHeliocentricPosition],
    [ASTEROID.NESSUS, nessusHeliocentricPosition],
  ]);
}

/** Geometric heliocentric position in fixed mean-J2000 ecliptic axes, in AU. */
export function asteroidHeliocentricPosition(body, jdTT) {
  const position = positionRegistry().get(body);
  if (!position) throw new RangeError(`unknown lightweight asteroid: ${body}`);
  return position(jdTT);
}

/** Geometric geocentric position in fixed mean-J2000 ecliptic axes, in AU. */
export function asteroidGeocentricPosition(body, jdTT, accuracy = 'accurate') {
  return fromEarth(asteroidHeliocentricPosition(body, jdTT), jdTT, accuracy);
}

export const ASTEROID_MODEL_INFO = Object.freeze({
  bodies: Object.freeze(Object.values(ASTEROID)),
  intervalYears: Object.freeze([START_YEAR, END_YEAR]),
  frame: 'J2000 mean/dynamical ecliptic and equinox',
  center: 'Sun',
  unit: 'AU',
  model: 'segmented Poisson elements and adaptive Cartesian Chebyshev fits',
  continuity: 'quintic boundary correction',
  positionErrorBudgetKm: Object.freeze({
    ceres: 100000,
    pallas: 450000,
    juno: 600000,
    vesta: 75000,
    eros: 200000,
    lilith_1181: 100000,
    chiron: 10000,
    pholus: 10000,
    nessus: 10000,
  }),
});
