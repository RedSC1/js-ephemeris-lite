import { earthHeliocentricState } from 'js-ephemeris-lite/ephemeris';
import {
  ARCSEC_TO_RAD, iau2000bNutation, meanEclipticOfDateMatrix,
  meanObliquityIau2006, vondrak2011PrecessionMatrix,
  type CoordinateVector3, type Matrix3,
} from 'js-ephemeris-lite/coordinates';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const J2000 = 2451545;
const CENTURY_DAYS = 36525;
const YEAR_DAYS = 365.25;
const AU_PER_PARALLAX_MAS = 648000000 / Math.PI;
const KM_PER_SECOND_TO_AU_PER_DAY = 86400 / 149597870.7;
const LIGHT_TIME_DAYS_PER_AU = 149597870.7 / 299792.458 / 86400;

export const AYANAMSHAS = Object.freeze([
  'fagan-bradley', 'lahiri', 'raman', 'krishnamurti',
  'galactic-center-0-sagittarius', 'true-chitra',
  'true-revati', 'true-pushya', 'true-mula',
] as const);
export type BuiltinAyanamsha = typeof AYANAMSHAS[number];
export type SiderealPrecessionModel = 'vondrak-2011' | 'iau-2006';

export interface ReferenceEpochAyanamsha {
  readonly kind: 'reference-epoch';
  readonly id: string;
  readonly referenceJdTT: number;
  readonly offsetDeg: number;
}

export type Ayanamsha = BuiltinAyanamsha | ReferenceEpochAyanamsha;

export type SiderealReferencePlane =
  | Readonly<{ kind: 'ecliptic-of-date' }>
  | Readonly<{ kind: 'j2000-ecliptic' }>
  | Readonly<{ kind: 'ecliptic-at-epoch'; referenceJdTT: number }>
  | Readonly<{ kind: 'solar-system-invariable'; referenceJdTT: number }>;

export interface SiderealZodiac {
  readonly kind: 'sidereal';
  readonly ayanamsha: Ayanamsha;
  readonly precession: SiderealPrecessionModel;
  readonly referencePlane: SiderealReferencePlane;
}

export interface AyanamshaOptions {
  /** Include longitude nutation for comparison with an apparent tropical longitude. */
  apparent?: boolean;
  precession?: SiderealPrecessionModel;
}

const REFERENCE_MODELS: Readonly<Record<string, ReferenceEpochAyanamsha & {
  historicalPrecession: 'iau-1976' | 'newcomb-1895';
}>> = Object.freeze({
  'fagan-bradley': Object.freeze({ kind: 'reference-epoch', id: 'fagan-bradley',
    referenceJdTT: 2433282.42346, offsetDeg: 24 + 2 / 60 + 31.36 / 3600,
    historicalPrecession: 'newcomb-1895' }),
  lahiri: Object.freeze({ kind: 'reference-epoch', id: 'lahiri',
    referenceJdTT: 2435553.5, offsetDeg: 23.245524742777778,
    historicalPrecession: 'iau-1976' }),
  raman: Object.freeze({ kind: 'reference-epoch', id: 'raman',
    referenceJdTT: 2415020, offsetDeg: 360 - 338.98556,
    historicalPrecession: 'newcomb-1895' }),
  krishnamurti: Object.freeze({ kind: 'reference-epoch', id: 'krishnamurti',
    referenceJdTT: 2415020, offsetDeg: 360 - 337.636111,
    historicalPrecession: 'newcomb-1895' }),
});

interface StarAnchor {
  epochJdTT?: number;
  raDeg: number; decDeg: number; pmRaMasPerYear: number; pmDecMasPerYear: number;
  parallaxMas: number; radialVelocityKmPerSecond: number; assignedLongitudeDeg: number;
}

const STAR_ANCHORS: Readonly<Record<string, StarAnchor>> = Object.freeze({
  // Gaia DR3 J2016.0 and Hipparcos J1991.25; proper motion in RA includes cos(dec).
  'true-revati': Object.freeze({ raDeg: 18.433498115965318, decDeg: 7.575124155405294,
    pmRaMasPerYear: 142.69253661320377, pmDecMasPerYear: -53.05106618089854,
    parallaxMas: 24.459463797530493, radialVelocityKmPerSecond: 0,
    epochJdTT: J2000 + 16 * YEAR_DAYS, assignedLongitudeDeg: 359 + 50 / 60 }),
  'true-pushya': Object.freeze({ raDeg: 131.17116036160883, decDeg: 18.153295569011824,
    pmRaMasPerYear: -18.435108978431952, pmDecMasPerYear: -227.81251386276287,
    parallaxMas: 23.827111033669258, radialVelocityKmPerSecond: 0,
    epochJdTT: J2000 + 16 * YEAR_DAYS, assignedLongitudeDeg: 106 }),
  'true-mula': Object.freeze({ raDeg: 263.40219373, decDeg: -37.10374835,
    pmRaMasPerYear: -8.9, pmDecMasPerYear: -29.95, parallaxMas: 4.64,
    radialVelocityKmPerSecond: 0, epochJdTT: J2000 - 8.75 * YEAR_DAYS, assignedLongitudeDeg: 240 }),
  'true-chitra': Object.freeze({ raDeg: 201.298247375, decDeg: -11.161319472222222,
    pmRaMasPerYear: -42.35, pmDecMasPerYear: -30.67, parallaxMas: 13.06,
    radialVelocityKmPerSecond: -10, assignedLongitudeDeg: 180 }),
  'galactic-center-0-sagittarius': Object.freeze({ raDeg: 266.416816625,
    decDeg: -29.007824972222222, pmRaMasPerYear: -2.755718425,
    pmDecMasPerYear: -5.547, parallaxMas: 0.125, radialVelocityKmPerSecond: 0,
    assignedLongitudeDeg: 240 }),
});

const normDeg = (value: number) => ((value % 360) + 360) % 360;

function finite(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new TypeError(`${name} must be finite`);
}

function multiply(a: Matrix3, b: Matrix3): Matrix3 {
  return a.map(row => b[0].map((_, column) => row[0] * b[0][column]
    + row[1] * b[1][column] + row[2] * b[2][column])) as Matrix3;
}

function transform(matrix: Matrix3, vector: readonly number[]): CoordinateVector3 {
  return matrix.map(row => row[0] * vector[0] + row[1] * vector[1] + row[2] * vector[2]) as CoordinateVector3;
}

function scale(vector: readonly number[], factor: number): CoordinateVector3 {
  return vector.map(value => value * factor) as CoordinateVector3;
}

function add(a: readonly number[], b: readonly number[]): CoordinateVector3 {
  return a.map((value, index) => value + b[index]) as CoordinateVector3;
}

function dot(a: readonly number[], b: readonly number[]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: readonly number[], b: readonly number[]): CoordinateVector3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(vector: readonly number[]): CoordinateVector3 {
  return scale(vector, 1 / Math.hypot(...vector));
}

function aberrate(position: CoordinateVector3, observerVelocity: CoordinateVector3): CoordinateVector3 {
  const distance = Math.hypot(...position), p = scale(position, 1 / distance);
  const beta = scale(observerVelocity, LIGHT_TIME_DAYS_PER_AU);
  const inverseGamma = Math.sqrt(1 - dot(beta, beta)), product = dot(p, beta);
  return scale(unit(add(scale(p, inverseGamma), scale(beta, 1 + product / (1 + inverseGamma)))), distance);
}

function solarDeflection(position: CoordinateVector3, earth: CoordinateVector3, target: CoordinateVector3): CoordinateVector3 {
  const distance = Math.hypot(...position), earthDistance = Math.hypot(...earth);
  const p = unit(position), e = unit(earth), q = unit(target);
  const limb = 695700 / 149597870.7 / earthDistance;
  const weight = 1.97412574336e-8 / earthDistance / Math.max(1 + dot(q, e), limb * limb / 2);
  return scale(unit(add(p, scale(cross(p, cross(e, q)), weight))), distance);
}

function transpose(matrix: Matrix3): Matrix3 {
  return matrix[0].map((_, column) => matrix.map(row => row[column])) as Matrix3;
}

function rotationX(angle: number): Matrix3 {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [[1, 0, 0], [0, c, s], [0, -s, c]];
}

function rotationZ(angle: number): Matrix3 {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [[c, s, 0], [-s, c, 0], [0, 0, 1]];
}

// Root ephemeris vectors already use the fixed J2000 mean ecliptic. This is
// the actual ICRF -> J2000-ecliptic basis, not meanEclipticOfDateMatrix(J2000),
// whose input and output frames coincide and therefore returns identity.
const ROOT_J2000_ECLIPTIC = multiply(
  rotationX(meanObliquityIau2006(J2000)), vondrak2011PrecessionMatrix(J2000),
);

function precessionZetaZTheta(zeta: number, z: number, theta: number): Matrix3 {
  const st = Math.sin(theta), ct = Math.cos(theta), szeta = Math.sin(zeta), czeta = Math.cos(zeta);
  const sz = Math.sin(z), cz = Math.cos(z), a = czeta * ct, b = szeta * ct;
  return [[a * cz - szeta * sz, -(b * cz + czeta * sz), -st * cz],
    [a * sz + szeta * cz, -(b * sz - czeta * cz), -st * sz],
    [czeta * st, -szeta * st, ct]];
}

function iau1976Precession(jdTT: number): { matrix: Matrix3; obliquity: number } {
  const t = (jdTT - J2000) / CENTURY_DAYS;
  const zeta = ((0.017998 * t + 0.30188) * t + 2306.2181) * t * ARCSEC_TO_RAD;
  const z = ((0.018203 * t + 1.09468) * t + 2306.2181) * t * ARCSEC_TO_RAD;
  const theta = ((-0.041833 * t - 0.42665) * t + 2004.3109) * t * ARCSEC_TO_RAD;
  const obliquity = (((1.813e-3 * t - 5.9e-4) * t - 46.815) * t + 84381.448) * ARCSEC_TO_RAD;
  return { matrix: precessionZetaZTheta(zeta, z, theta), obliquity };
}

function newcomb1895Precession(jdTT: number): { matrix: Matrix3; obliquity: number } {
  const millenniumDays = 365242.198782, b1850 = 2396758;
  const t0 = (J2000 - b1850) / millenniumDays, t1 = (jdTT - b1850) / millenniumDays;
  const t = t1 - t0, t2 = t * t, t3 = t2 * t;
  const z1 = 23035.5548 + 139.720 * t0 + 0.069 * t0 * t0;
  const zeta = (z1 * t + (30.242 - 0.269 * t0) * t2 + 17.996 * t3) * ARCSEC_TO_RAD;
  const z = (z1 * t + (109.478 - 0.387 * t0) * t2 + 18.324 * t3) * ARCSEC_TO_RAD;
  const theta = ((20051.125 - 85.294 * t0 - 0.365 * t0 * t0) * t
    + (-42.647 - 0.365 * t0) * t2 - 41.802 * t3) * ARCSEC_TO_RAD;
  const tn = (jdTT - b1850) / CENTURY_DAYS;
  const obliquity = (0.0017 * tn ** 3 - 0.0085 * tn ** 2 - 46.837 * tn + 84451.68) * ARCSEC_TO_RAD;
  return { matrix: precessionZetaZTheta(zeta, z, theta), obliquity };
}

function iau2006Precession(jdTT: number): Matrix3 {
  const t = (jdTT - J2000) / CENTURY_DAYS;
  const gamma = (-0.052928 + (10.556378 + (0.4932044 + (-0.00031238
    + (-0.000002788 + 0.000000026 * t) * t) * t) * t) * t) * ARCSEC_TO_RAD;
  const phi = (84381.412819 + (-46.811016 + (0.0511268 + (0.00053289
    + (-0.000000440 - 0.0000000176 * t) * t) * t) * t) * t) * ARCSEC_TO_RAD;
  const psi = (-0.041775 + (5038.481484 + (1.5584175 + (-0.00018522
    + (-0.000026452 - 0.0000000148 * t) * t) * t) * t) * t) * ARCSEC_TO_RAD;
  return multiply(rotationX(-meanObliquityIau2006(jdTT)),
    multiply(rotationZ(-psi), multiply(rotationX(phi), rotationZ(gamma))));
}

function precession(model: SiderealPrecessionModel, jdTT: number): Matrix3 {
  return model === 'iau-2006' ? iau2006Precession(jdTT) : vondrak2011PrecessionMatrix(jdTT);
}

function eclipticMatrix(model: SiderealPrecessionModel, jdTT: number): Matrix3 {
  if (model === 'vondrak-2011') return multiply(meanEclipticOfDateMatrix(jdTT), ROOT_J2000_ECLIPTIC);
  return multiply(rotationX(meanObliquityIau2006(jdTT)), precession(model, jdTT));
}

export function meanEclipticToIcrf(vector: readonly number[], jdTT: number) {
  return transform(transpose(eclipticMatrix('iau-2006', jdTT)), vector);
}

function historicalEcliptic(model: 'iau-1976' | 'newcomb-1895', jdTT: number): Matrix3 {
  const state = model === 'iau-1976' ? iau1976Precession(jdTT) : newcomb1895Precession(jdTT);
  return multiply(rotationX(state.obliquity), state.matrix);
}

function referenceModelAyanamsha(
  definition: ReferenceEpochAyanamsha & { historicalPrecession?: 'iau-1976' | 'newcomb-1895' },
  jdTT: number,
  model: SiderealPrecessionModel,
): number {
  const date = eclipticMatrix(model, jdTT), reference = eclipticMatrix(model, definition.referenceJdTT);
  const atReference = transform(reference, transform(transpose(date), [1, 0, 0]));
  let result = definition.offsetDeg - Math.atan2(atReference[1], atReference[0]) * RAD;
  if (definition.historicalPrecession) {
    const current = precession(model, definition.referenceJdTT);
    const historical = historicalEcliptic(definition.historicalPrecession, definition.referenceJdTT);
    const oldCoordinates = transform(historical, transform(transpose(current), [1, 0, 0]));
    result -= Math.atan2(oldCoordinates[1], oldCoordinates[0]) * RAD;
  }
  return normDeg(result);
}

function starAnchorAyanamsha(anchor: StarAnchor, jdTT: number, model: SiderealPrecessionModel): number {
  const ra = anchor.raDeg * DEG, dec = anchor.decDeg * DEG;
  const direction: CoordinateVector3 = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
  const alpha: CoordinateVector3 = [-Math.sin(ra), Math.cos(ra), 0];
  const beta: CoordinateVector3 = [-Math.sin(dec) * Math.cos(ra), -Math.sin(dec) * Math.sin(ra), Math.cos(dec)];
  const distance = AU_PER_PARALLAX_MAS / anchor.parallaxMas;
  const velocity = direction.map((value, index) => value * anchor.radialVelocityKmPerSecond * KM_PER_SECOND_TO_AU_PER_DAY
    + alpha[index] * anchor.pmRaMasPerYear / (anchor.parallaxMas * YEAR_DAYS)
    + beta[index] * anchor.pmDecMasPerYear / (anchor.parallaxMas * YEAR_DAYS)) as CoordinateVector3;
  const elapsed = jdTT - (anchor.epochJdTT ?? J2000);
  const star = direction.map((value, index) => value * distance + velocity[index] * elapsed) as CoordinateVector3;
  const earth = earthHeliocentricState(jdTT), rootInverse = transpose(ROOT_J2000_ECLIPTIC);
  const earthIcrf = transform(rootInverse, earth.position);
  const earthVelocityIcrf = transform(rootInverse, earth.velocity);
  let geocentric = star.map((value, index) => value - earthIcrf[index]) as CoordinateVector3;
  geocentric = solarDeflection(geocentric, earthIcrf, star);
  geocentric = aberrate(geocentric, earthVelocityIcrf);
  const date = transform(eclipticMatrix(model, jdTT), geocentric);
  return normDeg(Math.atan2(date[1], date[0]) * RAD - anchor.assignedLongitudeDeg);
}

function resolveAyanamsha(value: Ayanamsha): ReferenceEpochAyanamsha | StarAnchor {
  if (typeof value === 'string') {
    if (!AYANAMSHAS.includes(value)) throw new RangeError(`unknown ayanamsha: ${value}`);
    return REFERENCE_MODELS[value] ?? STAR_ANCHORS[value];
  }
  if (!value || value.kind !== 'reference-epoch') throw new TypeError('invalid ayanamsha definition');
  if (!value.id || !Number.isFinite(value.referenceJdTT) || !Number.isFinite(value.offsetDeg)) {
    throw new TypeError('invalid reference-epoch ayanamsha');
  }
  return value;
}

function validatePrecession(value: SiderealPrecessionModel): void {
  if (value !== 'vondrak-2011' && value !== 'iau-2006') {
    throw new RangeError(`unknown sidereal precession model: ${value}`);
  }
}

function validateReferencePlane(value: SiderealReferencePlane): void {
  if (!value || !['ecliptic-of-date', 'j2000-ecliptic', 'ecliptic-at-epoch',
    'solar-system-invariable'].includes(value.kind)) throw new RangeError('unknown sidereal reference plane');
  if (value.kind === 'ecliptic-at-epoch' || value.kind === 'solar-system-invariable') {
    finite(value.referenceJdTT, 'referencePlane.referenceJdTT');
  }
}

export function referenceEpochAyanamsha(input: Omit<ReferenceEpochAyanamsha, 'kind'>): ReferenceEpochAyanamsha {
  if (!input.id) throw new TypeError('id must not be empty');
  finite(input.referenceJdTT, 'referenceJdTT'); finite(input.offsetDeg, 'offsetDeg');
  return Object.freeze({ kind: 'reference-epoch', id: input.id,
    referenceJdTT: input.referenceJdTT, offsetDeg: normDeg(input.offsetDeg) });
}

export function ayanamshaDegrees(value: Ayanamsha, jdTT: number, options: AyanamshaOptions = {}): number {
  finite(jdTT, 'jdTT');
  const definition = resolveAyanamsha(value), model = options.precession ?? 'vondrak-2011';
  validatePrecession(model);
  let result = 'assignedLongitudeDeg' in definition
    ? starAnchorAyanamsha(definition, jdTT, model)
    : referenceModelAyanamsha(definition, jdTT, model);
  if (options.apparent !== false) result += iau2000bNutation(jdTT).dpsi * RAD;
  return normDeg(result);
}

export function siderealZodiac(
  ayanamsha: Ayanamsha = 'lahiri',
  options: { precession?: SiderealPrecessionModel; referencePlane?: SiderealReferencePlane } = {},
): SiderealZodiac {
  resolveAyanamsha(ayanamsha);
  const selectedPrecession = options.precession ?? 'vondrak-2011';
  const selectedPlane = options.referencePlane ?? Object.freeze({ kind: 'ecliptic-of-date' as const });
  validatePrecession(selectedPrecession); validateReferencePlane(selectedPlane);
  return Object.freeze({ kind: 'sidereal', ayanamsha,
    precession: selectedPrecession, referencePlane: Object.freeze({ ...selectedPlane }) });
}

/** Matrix from this ephemeris' fixed J2000 ecliptic axes to a sidereal reference frame. */
export function siderealFrameMatrix(zodiac: SiderealZodiac, jdTT: number): Matrix3 {
  finite(jdTT, 'jdTT');
  if (!zodiac || zodiac.kind !== 'sidereal') throw new TypeError('zodiac must be a SiderealZodiac');
  resolveAyanamsha(zodiac.ayanamsha); validatePrecession(zodiac.precession);
  validateReferencePlane(zodiac.referencePlane);
  const rootInverse = transpose(ROOT_J2000_ECLIPTIC), plane = zodiac.referencePlane;
  let anchor = jdTT, matrix: Matrix3;
  if (plane.kind === 'ecliptic-of-date') {
    matrix = multiply(eclipticMatrix(zodiac.precession, jdTT), rootInverse);
  } else if (plane.kind === 'j2000-ecliptic') {
    anchor = J2000;
    matrix = multiply(eclipticMatrix(zodiac.precession, anchor), rootInverse);
  } else {
    finite(plane.referenceJdTT, 'referencePlane.referenceJdTT');
    anchor = plane.referenceJdTT;
    const anchorEcliptic = eclipticMatrix(zodiac.precession, anchor);
    if (plane.kind === 'ecliptic-at-epoch') {
      matrix = multiply(anchorEcliptic, rootInverse);
    } else {
      const inclination = 1.578701 * DEG, node = 107.582569 * DEG;
      let invariableIcrf = multiply(rotationX(inclination),
        multiply(rotationZ(node), eclipticMatrix(zodiac.precession, J2000)));
      const anchorEquinoxIcrf = transform(transpose(anchorEcliptic), [1, 0, 0]);
      const anchorInPlane = transform(invariableIcrf, anchorEquinoxIcrf);
      invariableIcrf = multiply(rotationZ(Math.atan2(anchorInPlane[1], anchorInPlane[0])), invariableIcrf);
      matrix = multiply(invariableIcrf, rootInverse);
    }
  }
  const ayanamsha = ayanamshaDegrees(zodiac.ayanamsha, anchor,
    { apparent: false, precession: zodiac.precession }) * DEG;
  return multiply(rotationZ(ayanamsha), matrix);
}

export function toSiderealVector(
  vectorJ2000Ecliptic: readonly [number, number, number], zodiac: SiderealZodiac, jdTT: number,
): CoordinateVector3 {
  if (vectorJ2000Ecliptic.length !== 3 || !vectorJ2000Ecliptic.every(Number.isFinite)) {
    throw new TypeError('vector must contain three finite values');
  }
  return transform(siderealFrameMatrix(zodiac, jdTT), vectorJ2000Ecliptic);
}

/** Convert a vector expressed on the true ecliptic/equinox of date to the selected sidereal frame. */
export function trueOfDateToSiderealVector(
  vectorTrueEcliptic: readonly [number, number, number], zodiac: SiderealZodiac, jdTT: number,
): CoordinateVector3 {
  if (vectorTrueEcliptic.length !== 3 || !vectorTrueEcliptic.every(Number.isFinite)) {
    throw new TypeError('vector must contain three finite values');
  }
  const mean = transform(rotationZ(iau2000bNutation(jdTT).dpsi), vectorTrueEcliptic);
  const j2000 = transform(transpose(meanEclipticOfDateMatrix(jdTT)), mean);
  return toSiderealVector(j2000, zodiac, jdTT);
}

export function siderealLongitudeDeg(tropicalLongitudeDeg: number, zodiac: SiderealZodiac, jdTT: number): number {
  finite(tropicalLongitudeDeg, 'tropicalLongitudeDeg');
  if (zodiac.referencePlane.kind !== 'ecliptic-of-date') {
    throw new RangeError('a fixed or invariable reference plane requires a three-dimensional vector');
  }
  return normDeg(tropicalLongitudeDeg - ayanamshaDegrees(zodiac.ayanamsha, jdTT,
    { apparent: true, precession: zodiac.precession }));
}
