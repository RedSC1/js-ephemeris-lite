import { apparentBodyPosition, apparentBodyState, createApparentEvaluator, greenwichSiderealTime, SKY_BODIES } from 'js-ephemeris-lite/apparent';
import type { SkyBody } from 'js-ephemeris-lite/apparent';
import type { Accuracy } from 'js-ephemeris-lite/accuracy';
import { iau2000bNutation } from 'js-ephemeris-lite/coordinates';
import { JulianTime } from 'js-ephemeris-lite/time';
import {
  calculateHouses, housePosition, housePositionFromEcliptic, type ExternalEphemerisTarget, type HouseResult, type HouseSystem,
  LUNAR_POINTS, lunarPointState, type LunarPoint,
  type SiderealZodiac, trueOfDateToSiderealVector, toSiderealVector,
} from './index.js';
import { detectAspects, MAJOR_ASPECTS, type AspectDefinition, type AspectResult } from './aspects.js';
import type { ArabicPartDefinition } from './parts.js';
import { zodiacPosition, type ZodiacSign } from './zodiac.js';

export const WESTERN_DEFAULT_TARGETS = Object.freeze([...SKY_BODIES, 'true-node'] as const);
export type BuiltinTarget = SkyBody | LunarPoint;
export type WesternTarget = BuiltinTarget | ExternalEphemerisTarget;

export interface WesternChartInput {
  time: JulianTime;
  location: { longitudeDeg: number; latitudeDeg: number };
  targets: readonly WesternTarget[];
  houseSystem?: HouseSystem;
  /** Body placements only. Arabic parts remain longitude-based. */
  housePlacement?: 'longitude' | 'geometric';
  accuracy?: Accuracy;
  parts?: readonly ArabicPartDefinition[];
  aspects?: readonly AspectDefinition[] | false;
  /** Tropical by default; sidereal configuration and precession live in astrology-core-lite. */
  zodiac?: 'tropical' | SiderealZodiac;
}

export interface WesternChartPoint {
  tropicalLongitudeDeg: number;
  tropicalLatitudeDeg: number;
  id: string;
  name: string;
  kind: string;
  glyphId?: string;
  longitudeDeg: number;
  latitudeDeg: number;
  distanceAu: number;
  longitudeSpeedDegPerDay: number;
  retrograde: boolean;
  sign: ZodiacSign;
  signIndex: number;
  signDegree: number;
  house: number;
  houseFraction: number;
}

export interface WesternChartPart {
  id: string;
  name: string;
  glyphId?: string;
  tradition?: string;
  longitudeDeg: number;
  sign: ZodiacSign;
  signDegree: number;
  house: number;
}

export interface WesternChart {
  housePlacement: 'longitude' | 'geometric';
  time: JulianTime;
  location: Readonly<{ longitudeDeg: number; latitudeDeg: number }>;
  houses: HouseResult;
  points: readonly WesternChartPoint[];
  parts: readonly Readonly<WesternChartPart>[];
  aspects: readonly AspectResult[];
  sect: 'day' | 'night';
  zodiac: 'tropical' | SiderealZodiac;
}

function customState(target: ExternalEphemerisTarget, jdTT: number, accuracy?: Accuracy) {
  const evaluator = createApparentEvaluator(
    (_body: string, epoch: number) => {
      const state = target.heliocentricState(epoch);
      return { position: [...state.position], velocity: [...state.velocity] };
    },
    () => {},
  );
  return evaluator.apparentBodyState(target.id, jdTT, { accuracy, frame: 'true-of-date' });
}

function customPosition(target: ExternalEphemerisTarget, jdTT: number, accuracy?: Accuracy) {
  const evaluator = createApparentEvaluator(
    (_body: string, epoch: number) => {
      const state = target.heliocentricState(epoch);
      return { position: [...state.position], velocity: [...state.velocity] };
    },
    () => {},
  );
  return evaluator.apparentBodyPosition(target.id, jdTT, { accuracy, frame: 'j2000' });
}

const normDeg = (value: number) => ((value % 360) + 360) % 360;
const signedDeg = (value: number) => {
  const normalized = normDeg(value);
  return normalized >= 180 ? normalized - 360 : normalized;
};

function spherical(vector: readonly number[]) {
  return { longitudeDeg: normDeg(Math.atan2(vector[1], vector[0]) * 180 / Math.PI),
    latitudeDeg: Math.atan2(vector[2], Math.hypot(vector[0], vector[1])) * 180 / Math.PI,
    distanceAu: Math.hypot(...vector) };
}

function siderealTargetPosition(target: WesternTarget, jdTT: number, zodiac: SiderealZodiac, accuracy?: Accuracy) {
  if (typeof target === 'string' && LUNAR_POINTS.includes(target as LunarPoint)) {
    const point = lunarPointState(target as LunarPoint, jdTT, accuracy);
    const longitude = point.longitudeDeg * Math.PI / 180, latitude = point.latitudeDeg * Math.PI / 180;
    const vector = [Math.cos(latitude) * Math.cos(longitude), Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude)] as [number, number, number];
    return { ...spherical(trueOfDateToSiderealVector(vector, zodiac, jdTT)), distanceAu: Number.NaN };
  }
  const state = typeof target === 'string'
    ? apparentBodyPosition(target as SkyBody, jdTT, { accuracy, frame: 'j2000' })
    : customPosition(target, jdTT, accuracy);
  return spherical(toSiderealVector(state.eclipticPositionAu, zodiac, jdTT));
}

function siderealTargetState(target: WesternTarget, jdTT: number, zodiac: SiderealZodiac, accuracy?: Accuracy) {
  const step = 0.0005, current = siderealTargetPosition(target, jdTT, zodiac, accuracy);
  const before = siderealTargetPosition(target, jdTT - step, zodiac, accuracy);
  const after = siderealTargetPosition(target, jdTT + step, zodiac, accuracy);
  return { ...current,
    longitudeSpeedDegPerDay: signedDeg(after.longitudeDeg - before.longitudeDeg) / (2 * step),
    latitudeSpeedDegPerDay: (after.latitudeDeg - before.latitudeDeg) / (2 * step) };
}

function siderealHouses(houses: HouseResult, zodiac: SiderealZodiac, jdTT: number): HouseResult {
  const convert = (longitudeDeg: number) => {
    const longitude = longitudeDeg * Math.PI / 180;
    const vector: [number, number, number] = [Math.cos(longitude), Math.sin(longitude), 0];
    return spherical(trueOfDateToSiderealVector(vector, zodiac, jdTT)).longitudeDeg;
  };
  const ascendantDeg = convert(houses.ascendantDeg);
  const cusps = houses.resolvedSystem === 'whole-sign'
    ? Array.from({ length: 12 }, (_, i) => ((Math.floor(ascendantDeg / 30) + i) % 12) * 30)
    : houses.cuspsDeg.map(convert);
  return Object.freeze({ ...houses, ascendantDeg,
    midheavenDeg: convert(houses.midheavenDeg), vertexDeg: convert(houses.vertexDeg),
    eastPointDeg: convert(houses.eastPointDeg), cuspsDeg: Object.freeze(cusps) });
}

function ref(longitudes: ReadonlyMap<string, number>, id: string): number {
  const value = longitudes.get(id);
  if (value === undefined) throw new RangeError(`Arabic part references unavailable point: ${id}`);
  return value;
}

export function calculateWesternChart(input: WesternChartInput): WesternChart {
  if (input.housePlacement !== undefined && !['longitude', 'geometric'].includes(input.housePlacement))
    throw new RangeError('unknown house placement');
  if (!(input.time instanceof JulianTime)) throw new TypeError('time must be a JulianTime');
  if (!Array.isArray(input.targets) || input.targets.length === 0) throw new TypeError('targets must not be empty');
  const zodiacSystem = input.zodiac ?? 'tropical';
  const tropicalHouses = calculateHouses({ time: input.time, ...input.location, system: input.houseSystem });
  const houses = zodiacSystem === 'tropical' ? tropicalHouses
    : siderealHouses(tropicalHouses, zodiacSystem, input.time.jdTT);
  const ids = new Set<string>();
  const points = input.targets.map(target => {
    const id = typeof target === 'string' ? target : target.id;
    if (typeof target !== 'string' && (SKY_BODIES.includes(id as SkyBody)
      || LUNAR_POINTS.includes(id as LunarPoint))) throw new RangeError(`custom target ID collides with a built-in target: ${id}`);
    if (ids.has(id)) throw new RangeError(`duplicate astrology target: ${id}`);
    ids.add(id);
    const tropicalState = () => typeof target === 'string'
      ? LUNAR_POINTS.includes(target as LunarPoint)
        ? { ...lunarPointState(target as LunarPoint, input.time.jdTT, input.accuracy), distanceAu: Number.NaN }
        : apparentBodyState(target as SkyBody, input.time.jdTT, { accuracy: input.accuracy, frame: 'true-of-date' })
      : customState(target, input.time.jdTT, input.accuracy);
    const state = zodiacSystem !== 'tropical'
      ? siderealTargetState(target, input.time.jdTT, zodiacSystem, input.accuracy)
      : tropicalState();
    const zodiac = zodiacPosition(state.longitudeDeg);
    // Local geometry is independent of the displayed zodiac and reference plane.
    const geometric = input.housePlacement === 'geometric';
    const direction = zodiacSystem !== 'tropical' ? tropicalState() : state;
    const placement = geometric ? housePositionFromEcliptic({
      armcDeg: tropicalHouses.armcDeg, latitudeDeg: input.location.latitudeDeg,
      trueObliquityDeg: iau2000bNutation(input.time.jdTT).trueObliquity * 180 / Math.PI,
      system: tropicalHouses.resolvedSystem, longitudeDeg: direction.longitudeDeg,
      eclipticLatitudeDeg: direction.latitudeDeg,
    }) : housePosition(houses, state.longitudeDeg);
    const glyphId = typeof target === 'string' ? undefined
      : 'glyphId' in target && typeof target.glyphId === 'string' ? target.glyphId : undefined;
    return Object.freeze({
      id, name: typeof target === 'string' ? target : target.name,
      kind: typeof target === 'string' ? 'body' : target.kind,
      ...(glyphId ? { glyphId } : {}),
      longitudeDeg: state.longitudeDeg, latitudeDeg: state.latitudeDeg, distanceAu: state.distanceAu,
      tropicalLongitudeDeg: direction.longitudeDeg, tropicalLatitudeDeg: direction.latitudeDeg,
      longitudeSpeedDegPerDay: state.longitudeSpeedDegPerDay,
      retrograde: state.longitudeSpeedDegPerDay < 0,
      sign: zodiac.sign, signIndex: zodiac.signIndex, signDegree: zodiac.degree,
      house: placement.house, houseFraction: placement.fraction,
    });
  });
  const longitudeMap = new Map(points.map(point => [point.id, point.longitudeDeg]));
  longitudeMap.set('ascendant', houses.ascendantDeg);
  longitudeMap.set('midheaven', houses.midheavenDeg);
  const sun = apparentBodyPosition('sun', input.time.jdTT, { accuracy: input.accuracy, frame: 'true-of-date' });
  const sunEquatorial = { rightAscensionDeg: sun.rightAscensionDeg, declinationDeg: sun.declinationDeg };
  const siderealDeg = greenwichSiderealTime(input.time.jdUT1, input.time.jdTT) + input.location.longitudeDeg;
  const hourAngle = (((siderealDeg - sunEquatorial.rightAscensionDeg) % 360) + 540) % 360 - 180;
  const latitude = input.location.latitudeDeg * Math.PI / 180;
  const declination = sunEquatorial.declinationDeg * Math.PI / 180;
  const altitude = Math.asin(Math.sin(latitude) * Math.sin(declination)
    + Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle * Math.PI / 180));
  const sect: 'day' | 'night' = altitude >= 0 ? 'day' : 'night';
  const parts = (input.parts ?? []).map(part => {
    if (longitudeMap.has(part.id)) throw new RangeError(`duplicate astrology point: ${part.id}`);
    const formula = sect === 'night' && part.nightFormula ? part.nightFormula : part.dayFormula;
    const longitude = ((ref(longitudeMap, formula[0]) + ref(longitudeMap, formula[1])
      - ref(longitudeMap, formula[2])) % 360 + 360) % 360;
    const zodiac = zodiacPosition(longitude), placement = housePosition(houses, longitude);
    longitudeMap.set(part.id, longitude);
    return Object.freeze({ id: part.id, name: part.name ?? part.id,
      ...(part.glyphId ? { glyphId: part.glyphId } : {}),
      ...(part.tradition ? { tradition: part.tradition } : {}), longitudeDeg: longitude,
      sign: zodiac.sign, signDegree: zodiac.degree, house: placement.house });
  });
  const aspectPoints = [
    ...points.map(point => ({ id: point.id, longitudeDeg: point.longitudeDeg,
      longitudeSpeedDegPerDay: point.longitudeSpeedDegPerDay })),
    ...parts.map(part => ({ id: part.id, longitudeDeg: part.longitudeDeg })),
  ];
  return Object.freeze({
    time: input.time,
    housePlacement: input.housePlacement ?? 'longitude',
    location: Object.freeze({ ...input.location }), houses,
    points: Object.freeze(points), parts: Object.freeze(parts),
    aspects: input.aspects === false ? Object.freeze([]) : detectAspects(aspectPoints, input.aspects ?? MAJOR_ASPECTS),
    sect, zodiac: zodiacSystem,
  });
}
