import { greenwichSiderealTime } from 'js-ephemeris-lite/apparent';
import { iau2000bNutation } from 'js-ephemeris-lite/coordinates';
import { JulianTime } from 'js-ephemeris-lite/time';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const TWO_PI = 2 * Math.PI;
const SMALL = 1e-14;
const PLACIDUS_TOLERANCE = 0.001 * Math.PI / 648000;

export const HOUSE_SYSTEMS = Object.freeze([
  'whole-sign', 'equal', 'porphyry', 'placidus', 'koch',
  'regiomontanus', 'campanus', 'alcabitius', 'polich-page', 'morinus',
  'equal-mc', 'vehlow', 'sripati', 'meridian',
] as const);
export type HouseSystem = typeof HOUSE_SYSTEMS[number];

export interface HouseGeometryInput {
  armcDeg: number;
  latitudeDeg: number;
  trueObliquityDeg: number;
  system?: HouseSystem;
}

export interface HouseCalculationInput {
  time: JulianTime;
  longitudeDeg: number;
  latitudeDeg: number;
  system?: HouseSystem;
}

export interface HouseResult {
  requestedSystem: HouseSystem;
  resolvedSystem: HouseSystem;
  usedFallback: boolean;
  armcDeg: number;
  ascendantDeg: number;
  midheavenDeg: number;
  vertexDeg: number;
  eastPointDeg: number;
  cuspsDeg: readonly number[];
}

const norm = (x: number) => ((x % TWO_PI) + TWO_PI) % TWO_PI;
const normDeg = (x: number) => ((x % 360) + 360) % 360;
const signed = (x: number) => {
  const value = norm(x);
  return value >= Math.PI ? value - TWO_PI : value;
};
const clamp = (x: number) => Math.max(-1, Math.min(1, x));

function finite(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new TypeError(`${name} must be finite`);
}

function ascendant(armc: number, obliquity: number, latitude: number): number {
  const x = -(Math.sin(obliquity) * Math.tan(latitude)
    + Math.cos(obliquity) * Math.sin(armc));
  return norm(Math.atan2(Math.cos(armc), x));
}

function midheaven(armc: number, obliquity: number): number {
  return norm(Math.atan2(Math.sin(armc), Math.cos(armc) * Math.cos(obliquity)));
}

function intersection(angle: number, poleLatitude: number, obliquity: number): number {
  return norm(Math.atan2(
    Math.sin(angle),
    Math.cos(obliquity) * Math.cos(angle) - Math.sin(obliquity) * Math.tan(poleLatitude),
  ));
}

function vertex(armc: number, obliquity: number, latitude: number): number {
  const pole = latitude >= 0 ? Math.PI / 2 - latitude : -Math.PI / 2 - latitude;
  let value = intersection(armc - Math.PI / 2, pole, obliquity);
  if (Math.abs(latitude) <= obliquity && signed(value - midheaven(armc, obliquity)) > 0) {
    value = norm(value + Math.PI);
  }
  return value;
}

function angles(armc: number, obliquity: number, latitude: number) {
  let asc = ascendant(armc, obliquity, latitude);
  const mc = midheaven(armc, obliquity);
  if (signed(asc - mc) < 0) asc = norm(asc + Math.PI);
  return { asc, mc };
}

function equalCusps(first: number): number[] {
  return Array.from({ length: 12 }, (_, i) => norm(first + i * Math.PI / 6));
}

function quadrant(asc: number, mc: number, c2: number, c3: number, c11: number, c12: number): number[] {
  return [asc, c2, c3, norm(mc + Math.PI), norm(c11 + Math.PI), norm(c12 + Math.PI),
    norm(asc + Math.PI), norm(c2 + Math.PI), norm(c3 + Math.PI), mc, c11, c12];
}

function porphyry(asc: number, mc: number): number[] {
  const ic = norm(mc + Math.PI);
  const mcToAsc = norm(asc - mc), ascToIc = norm(ic - asc);
  return quadrant(asc, mc, norm(asc + ascToIc / 3), norm(asc + 2 * ascToIc / 3),
    norm(mc + mcToAsc / 3), norm(mc + 2 * mcToAsc / 3));
}

interface Dispatch { armc: number; latitude: number; obliquity: number; asc: number; mc: number }

function placidusCusp(rectasc: number, initialPole: number, latitude: number, obliquity: number, divisor: number): number | null {
  const sine = Math.sin(obliquity), tanLat = Math.tan(latitude);
  let cusp = intersection(rectasc, initialPole, obliquity);
  for (let iteration = 0; iteration < 100; iteration += 1) {
    const declinationInput = sine * Math.sin(cusp);
    if (declinationInput < -1 || declinationInput > 1) return null;
    const tanDeclination = Math.tan(Math.asin(declinationInput));
    if (Math.abs(tanDeclination) < SMALL) return norm(rectasc);
    const poleInput = tanLat * tanDeclination;
    if (poleInput < -1 || poleInput > 1) return null;
    const pole = Math.atan(Math.sin(Math.asin(poleInput) / divisor) / tanDeclination);
    const next = intersection(rectasc, pole, obliquity);
    if (iteration > 0 && Math.abs(signed(next - cusp)) < PLACIDUS_TOLERANCE) return next;
    cusp = next;
  }
  return null;
}

function placidus(data: Dispatch): number[] | null {
  if (Math.abs(data.latitude) >= Math.PI / 2 - data.obliquity) return null;
  const tanObl = Math.tan(data.obliquity);
  const aInput = Math.tan(data.latitude) * tanObl;
  if (aInput < -1 || aInput > 1) return null;
  const a = Math.asin(aInput);
  const p11 = Math.atan(Math.sin(a / 3) / tanObl);
  const p12 = Math.atan(Math.sin(2 * a / 3) / tanObl);
  const c11 = placidusCusp(data.armc + Math.PI / 6, p11, data.latitude, data.obliquity, 3);
  const c12 = placidusCusp(data.armc + Math.PI / 3, p12, data.latitude, data.obliquity, 1.5);
  const c2 = placidusCusp(data.armc + 2 * Math.PI / 3, p12, data.latitude, data.obliquity, 1.5);
  const c3 = placidusCusp(data.armc + 5 * Math.PI / 6, p11, data.latitude, data.obliquity, 3);
  return [c2, c3, c11, c12].some(value => value === null)
    ? null : quadrant(data.asc, data.mc, c2!, c3!, c11!, c12!);
}

function poleDivision(data: Dispatch, p11: number, p12: number): number[] {
  return quadrant(data.asc, data.mc,
    intersection(data.armc + 2 * Math.PI / 3, p12, data.obliquity),
    intersection(data.armc + 5 * Math.PI / 6, p11, data.obliquity),
    intersection(data.armc + Math.PI / 6, p11, data.obliquity),
    intersection(data.armc + Math.PI / 3, p12, data.obliquity));
}

function evaluate(system: HouseSystem, d: Dispatch): number[] | null {
  if (system === 'whole-sign') return equalCusps(Math.floor(norm(d.asc) * RAD / 30) * 30 * DEG);
  if (system === 'equal') return equalCusps(d.asc);
  if (system === 'equal-mc') return equalCusps(d.mc + Math.PI / 2);
  if (system === 'vehlow') return equalCusps(d.asc - Math.PI / 12);
  if (system === 'meridian') return Array.from({ length: 12 }, (_, i) =>
    midheaven(d.armc + ((i + 3) % 12) * Math.PI / 6, d.obliquity));
  if (system === 'sripati') {
    return porphyry(d.asc, d.mc).map((current, i, all) => {
      const previous = all[(i + 11) % 12];
      return norm(previous + norm(current - previous) / 2);
    });
  }
  if (system === 'porphyry') return porphyry(d.asc, d.mc);
  if (system === 'placidus') return placidus(d);
  if (system === 'koch') {
    if (Math.abs(d.latitude) >= Math.PI / 2 - d.obliquity || Math.abs(Math.cos(d.latitude)) < SMALL) return null;
    const sinA = clamp(Math.sin(d.mc) * Math.sin(d.obliquity) / Math.cos(d.latitude));
    const c = Math.atan2(Math.tan(d.latitude), Math.sqrt(Math.max(0, 1 - sinA * sinA)));
    const third = Math.asin(clamp(Math.sin(c) * sinA)) / 3;
    return quadrant(d.asc, d.mc,
      intersection(d.armc + 2 * Math.PI / 3 + third, d.latitude, d.obliquity),
      intersection(d.armc + 5 * Math.PI / 6 + 2 * third, d.latitude, d.obliquity),
      intersection(d.armc + Math.PI / 6 - 2 * third, d.latitude, d.obliquity),
      intersection(d.armc + Math.PI / 3 - third, d.latitude, d.obliquity));
  }
  if (system === 'regiomontanus') {
    if (Math.abs(Math.cos(d.latitude)) < SMALL) return null;
    return poleDivision(d, Math.atan(Math.tan(d.latitude) / 2),
      Math.atan(Math.tan(d.latitude) * Math.cos(Math.PI / 6)));
  }
  if (system === 'campanus') {
    const sinLat = Math.sin(d.latitude), cosLat = Math.cos(d.latitude);
    const p11 = Math.asin(clamp(0.5 * sinLat));
    const p12 = Math.asin(clamp(Math.cos(Math.PI / 6) * sinLat));
    const e11 = Math.atan2(Math.sqrt(3), cosLat), e12 = Math.atan2(1 / Math.sqrt(3), cosLat);
    return quadrant(d.asc, d.mc,
      intersection(d.armc + Math.PI / 2 + e12, p12, d.obliquity),
      intersection(d.armc + Math.PI / 2 + e11, p11, d.obliquity),
      intersection(d.armc + Math.PI / 2 - e11, p11, d.obliquity),
      intersection(d.armc + Math.PI / 2 - e12, p12, d.obliquity));
  }
  if (system === 'alcabitius') {
    if (Math.abs(Math.cos(d.latitude)) < SMALL) return null;
    const declination = Math.asin(clamp(Math.sin(d.asc) * Math.sin(d.obliquity)));
    const cosH = -Math.tan(d.latitude) * Math.tan(declination);
    if (cosH < -1 || cosH > 1) return null;
    const sd = Math.acos(cosH), sn = Math.PI - sd;
    return quadrant(d.asc, d.mc,
      intersection(d.armc + Math.PI - 2 * sn / 3, 0, d.obliquity),
      intersection(d.armc + Math.PI - sn / 3, 0, d.obliquity),
      intersection(d.armc + sd / 3, 0, d.obliquity),
      intersection(d.armc + 2 * sd / 3, 0, d.obliquity));
  }
  if (system === 'polich-page') {
    if (Math.abs(Math.cos(d.latitude)) < SMALL) return null;
    return poleDivision(d, Math.atan(Math.tan(d.latitude) / 3), Math.atan(2 * Math.tan(d.latitude) / 3));
  }
  return Array.from({ length: 12 }, (_, index) => {
    const sequence = (index + 2) % 12 + 1;
    const ra = d.armc + sequence * Math.PI / 6;
    return norm(Math.atan2(Math.cos(d.obliquity) * Math.sin(ra), Math.cos(ra)));
  });
}

function geometry(input: HouseGeometryInput): Dispatch {
  finite(input.armcDeg, 'armcDeg'); finite(input.latitudeDeg, 'latitudeDeg');
  finite(input.trueObliquityDeg, 'trueObliquityDeg');
  if (Math.abs(input.latitudeDeg) >= 90) throw new RangeError('latitudeDeg must be between -90 and 90');
  if (!(input.trueObliquityDeg > 0 && input.trueObliquityDeg < 90)) throw new RangeError('trueObliquityDeg must be between 0 and 90');
  const requested = input.system ?? 'placidus';
  if (!HOUSE_SYSTEMS.includes(requested)) throw new RangeError(`unknown house system: ${requested}`);
  const armc = norm(input.armcDeg * DEG), latitude = input.latitudeDeg * DEG;
  const obliquity = input.trueObliquityDeg * DEG;
  const { asc, mc } = angles(armc, obliquity, latitude);
  return { armc, latitude, obliquity, asc, mc };
}

export function calculateHousesFromArmc(input: HouseGeometryInput): HouseResult {
  const requested = input.system ?? 'placidus';
  const dispatch = geometry(input);
  const { armc, latitude, obliquity, asc, mc } = dispatch;
  const cusps = evaluate(requested, dispatch);
  if (!cusps || cusps.some(value => !Number.isFinite(value))) throw new RangeError(`${requested} house calculation failed`);
  return Object.freeze({
    requestedSystem: requested, resolvedSystem: requested, usedFallback: false,
    armcDeg: normDeg(armc * RAD), ascendantDeg: normDeg(asc * RAD),
    midheavenDeg: normDeg(mc * RAD), vertexDeg: normDeg(vertex(armc, obliquity, latitude) * RAD),
    eastPointDeg: normDeg(ascendant(armc, obliquity, 0) * RAD),
    cuspsDeg: Object.freeze(cusps.map(value => normDeg(value * RAD))),
  });
}

export function calculateHouses(input: HouseCalculationInput): HouseResult {
  if (!(input.time instanceof JulianTime)) throw new TypeError('time must be a JulianTime');
  finite(input.longitudeDeg, 'longitudeDeg'); finite(input.latitudeDeg, 'latitudeDeg');
  const nutation = iau2000bNutation(input.time.jdTT);
  return calculateHousesFromArmc({
    armcDeg: greenwichSiderealTime(input.time.jdUT1, input.time.jdTT) + input.longitudeDeg,
    latitudeDeg: input.latitudeDeg,
    trueObliquityDeg: nutation.trueObliquity * RAD,
    system: input.system,
  });
}

export function housePosition(houses: HouseResult, longitudeDeg: number) {
  finite(longitudeDeg, 'longitudeDeg');
  const longitude = normDeg(longitudeDeg);
  for (let index = 0; index < 12; index += 1) {
    const start = houses.cuspsDeg[index];
    const end = houses.cuspsDeg[(index + 1) % 12];
    const span = normDeg(end - start), offset = normDeg(longitude - start);
    if (offset < span || Math.abs(offset - span) <= 1e-12) {
      if (Math.abs(offset - span) <= 1e-12) {
        const next = (index + 1) % 12;
        return Object.freeze({ house: next + 1, fraction: 0, continuous: next + 1 });
      }
      const fraction = offset / span;
      return Object.freeze({ house: index + 1, fraction, continuous: index + 1 + fraction });
    }
  }
  throw new RangeError('invalid house cusp partition');
}

export const GEOMETRIC_HOUSE_SYSTEMS = Object.freeze([
  'placidus', 'koch', 'regiomontanus', 'campanus', 'alcabitius', 'polich-page', 'morinus', 'meridian',
] as const);

function semiArcSectors(angle: number, arc: number): number {
  const a = Math.abs(angle);
  const sectors = a <= arc ? 3 * a / arc : 3 + 3 * (a - arc) / (Math.PI - arc);
  return 9 + Math.sign(angle) * sectors;
}

function polichPageSectors(x: number, y: number, z: number, c: number, s: number): number {
  // Fold the lower half onto its antipode and bisect the position circle.
  const below = c * x + s * z < 0;
  if (below) { x = -x; y = -y; z = -z; }
  const half = Math.PI / 2;
  let lo = 0, hi = half;
  for (let i = 0; i < 52; ++i) {
    const theta = (lo + hi) / 2;
    const residual = c * Math.abs(y) * Math.cos(theta) - c * x * Math.sin(theta) - s * z * (theta / half);
    if (residual > 0) lo = theta;
    else hi = theta;
  }
  return 9 + (y < 0 || Object.is(y, -0) ? -3 : 3) * ((lo + hi) / 2) / half + (below ? 6 : 0);
}

/** Tropical ecliptic direction of date, in degrees. No longitude-only fallback. */
export function housePositionFromEcliptic(input: HouseGeometryInput & {
  longitudeDeg: number; eclipticLatitudeDeg: number; allowKochApproximation?: boolean;
}) {
  const system = input.system ?? 'placidus';
  const { armc, latitude, obliquity, asc } = geometry(input);
  finite(input.longitudeDeg, 'longitudeDeg');
  if (!(Math.abs(input.eclipticLatitudeDeg) <= 90)) throw new RangeError('invalid ecliptic latitude');
  const lon = norm(input.longitudeDeg * DEG), beta = input.eclipticLatitudeDeg * DEG;
  const ce = Math.cos(obliquity), se = Math.sin(obliquity);
  const c = Math.cos(latitude), s = Math.sin(latitude);
  const ex = Math.cos(beta) * Math.cos(lon), ey = Math.cos(beta) * Math.sin(lon);
  const eqY = ce * ey - se * Math.sin(beta);
  const x = ex * Math.cos(armc) + eqY * Math.sin(armc);
  const y = eqY * Math.cos(armc) - ex * Math.sin(armc);
  const z = se * ey + ce * Math.sin(beta);
  const radius = Math.hypot(x, y), angle = Math.atan2(y, x);
  const sector = Math.PI / 6;
  let sectors: number, approximate = false;
  function arc(limit: number): number {
    if (!(Math.abs(limit) < 1 - SMALL)) {
      if (system !== 'koch' || !input.allowKochApproximation || !Number.isFinite(limit))
        throw new RangeError('no diurnal semi-arc');
      approximate = true;
    }
    return Math.acos(clamp(limit));
  }
  if (system === 'morinus') {
    sectors = 9 + signed(Math.atan2(Math.sin(lon), ce * Math.cos(lon)) - armc) / sector;
  } else if (system === 'campanus' || system === 'regiomontanus') {
    const up = c * x + s * z;
    if (Math.hypot(up, y) <= SMALL) throw new RangeError('undefined horizon projection');
    sectors = Math.atan2(-up, system === 'campanus' ? y : c * y) / sector;
  } else {
    if (radius <= SMALL) throw new RangeError('undefined right ascension');
    if (system === 'meridian') sectors = 9 + angle / sector;
    else if (system === 'polich-page') sectors = polichPageSectors(x, y, z, c, s);
    else if (system === 'alcabitius') {
      const upper = arc(-Math.tan(latitude) * Math.tan(Math.asin(se * Math.sin(asc))));
      sectors = semiArcSectors(angle, angle >= 0 ? upper : Math.PI - upper);
    } else if (system === 'placidus') {
      sectors = semiArcSectors(angle, arc(-s * z / (c * radius)));
    } else if (system === 'koch') {
      const hour = Math.abs(y) <= SMALL * radius ? (x >= 0 ? 0 : -Math.PI) : angle;
      const target = arc(-s * z / (c * radius));
      const mc = arc(-s * Math.sin(armc) * se / (c * ce));
      const horizon = hour >= 0 ? hour - target : hour + target;
      if (mc <= SMALL || Math.abs(horizon) > mc + SMALL) throw new RangeError('outside Koch sectors');
      sectors = (hour >= 0 ? 0 : 6) + 3 * horizon / mc;
    } else throw new RangeError('unsupported geometric house system: ' + system);
  }
  let index = (sectors % 12 + 12) % 12;
  const nearest = Math.round(index);
  if (Math.abs(index - nearest) <= 1e-12) index = nearest % 12;
  return Object.freeze({ house: Math.floor(index) + 1, fraction: index - Math.floor(index),
    continuous: index + 1, approximate });
}
