import type { ZodiacSign } from './zodiac.js';

export const TRADITIONAL_PLANETS = Object.freeze([
  'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn',
] as const);
export type TraditionalPlanet = typeof TRADITIONAL_PLANETS[number];
export type Sect = 'day' | 'night';

export interface EssentialDignityInput {
  planet: TraditionalPlanet;
  sign: ZodiacSign;
  /** 0 <= degree < 30. */
  degree: number;
  sect: Sect;
}

export interface EssentialDignityResult {
  planet: TraditionalPlanet;
  sign: ZodiacSign;
  domicile: boolean;
  detriment: boolean;
  exaltation: boolean;
  fall: boolean;
  triplicity: 'day' | 'night' | 'participating' | null;
  bound: boolean;
  face: boolean;
  boundRuler: TraditionalPlanet;
  faceRuler: TraditionalPlanet;
}

export interface EssentialDignityRulers {
  sign: ZodiacSign;
  degree: number;
  domicile: TraditionalPlanet;
  exaltation: TraditionalPlanet | null;
  triplicity: Readonly<{ day: TraditionalPlanet; night: TraditionalPlanet; participating: TraditionalPlanet }>;
  bound: TraditionalPlanet;
  face: TraditionalPlanet;
}

export type SectCondition = 'in-sect' | 'out-of-sect' | 'common';
export type SolarCondition = 'cazimi' | 'combust' | 'under-beams' | 'free';
export type SolarPhase = 'oriental' | 'occidental' | 'conjunct';

export interface SolarConditionThresholds {
  cazimiDeg: number;
  combustDeg: number;
  underBeamsDeg: number;
}

export const DEFAULT_SOLAR_CONDITION_THRESHOLDS: Readonly<SolarConditionThresholds> = Object.freeze({
  cazimiDeg: 17 / 60,
  combustDeg: 8.5,
  underBeamsDeg: 17,
});

export interface TraditionalPlanetConditionInput {
  planet: TraditionalPlanet;
  longitudeDeg: number;
  sunLongitudeDeg: number;
  longitudeSpeedDegPerDay: number;
  sect: Sect;
  /** Defaults to 17′ / 8°30′ / 17°; callers may select another explicit tradition. */
  solarThresholds?: Readonly<SolarConditionThresholds>;
}

export interface TraditionalPlanetConditionResult {
  planet: TraditionalPlanet;
  sect: SectCondition;
  retrograde: boolean;
  solarPhase: SolarPhase | null;
  solarCondition: SolarCondition | null;
  solarSeparationDeg: number | null;
  solarThresholds: Readonly<SolarConditionThresholds>;
}

const SIGNS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const satisfies readonly ZodiacSign[];

const DOMICILES: Readonly<Record<TraditionalPlanet, readonly ZodiacSign[]>> = Object.freeze({
  sun: ['leo'], moon: ['cancer'], mercury: ['gemini', 'virgo'], venus: ['taurus', 'libra'],
  mars: ['aries', 'scorpio'], jupiter: ['sagittarius', 'pisces'], saturn: ['capricorn', 'aquarius'],
});

const EXALTATIONS: Readonly<Partial<Record<TraditionalPlanet, ZodiacSign>>> = Object.freeze({
  sun: 'aries', moon: 'taurus', mercury: 'virgo', venus: 'pisces',
  mars: 'capricorn', jupiter: 'cancer', saturn: 'libra',
});

type TriplicityRulers = Readonly<{ day: TraditionalPlanet; night: TraditionalPlanet; participating: TraditionalPlanet }>;
const TRIPLICITIES: Readonly<Record<'fire' | 'earth' | 'air' | 'water', TriplicityRulers>> = Object.freeze({
  fire: Object.freeze({ day: 'sun', night: 'jupiter', participating: 'saturn' }),
  earth: Object.freeze({ day: 'venus', night: 'moon', participating: 'mars' }),
  air: Object.freeze({ day: 'saturn', night: 'mercury', participating: 'jupiter' }),
  water: Object.freeze({ day: 'venus', night: 'mars', participating: 'moon' }),
});

const ELEMENT_BY_SIGN = Object.freeze({
  aries: 'fire', taurus: 'earth', gemini: 'air', cancer: 'water',
  leo: 'fire', virgo: 'earth', libra: 'air', scorpio: 'water',
  sagittarius: 'fire', capricorn: 'earth', aquarius: 'air', pisces: 'water',
} as const);

type Bound = readonly [endDegree: number, ruler: TraditionalPlanet];
const EGYPTIAN_BOUNDS: Readonly<Record<ZodiacSign, readonly Bound[]>> = Object.freeze({
  aries: [[6, 'jupiter'], [12, 'venus'], [20, 'mercury'], [25, 'mars'], [30, 'saturn']],
  taurus: [[8, 'venus'], [14, 'mercury'], [22, 'jupiter'], [27, 'saturn'], [30, 'mars']],
  gemini: [[6, 'mercury'], [12, 'jupiter'], [17, 'venus'], [24, 'mars'], [30, 'saturn']],
  cancer: [[7, 'mars'], [13, 'venus'], [19, 'mercury'], [26, 'jupiter'], [30, 'saturn']],
  leo: [[6, 'jupiter'], [11, 'venus'], [18, 'saturn'], [24, 'mercury'], [30, 'mars']],
  virgo: [[7, 'mercury'], [17, 'venus'], [21, 'jupiter'], [28, 'mars'], [30, 'saturn']],
  libra: [[6, 'saturn'], [14, 'mercury'], [21, 'jupiter'], [28, 'venus'], [30, 'mars']],
  scorpio: [[7, 'mars'], [11, 'venus'], [19, 'mercury'], [24, 'jupiter'], [30, 'saturn']],
  sagittarius: [[12, 'jupiter'], [17, 'venus'], [21, 'mercury'], [26, 'saturn'], [30, 'mars']],
  capricorn: [[7, 'mercury'], [14, 'jupiter'], [22, 'venus'], [26, 'saturn'], [30, 'mars']],
  aquarius: [[7, 'mercury'], [13, 'venus'], [20, 'jupiter'], [25, 'mars'], [30, 'saturn']],
  pisces: [[12, 'venus'], [16, 'jupiter'], [19, 'mercury'], [28, 'mars'], [30, 'saturn']],
});

const CHALDEAN_FACES = Object.freeze([
  'mars', 'sun', 'venus', 'mercury', 'moon', 'saturn', 'jupiter',
] as const satisfies readonly TraditionalPlanet[]);

const oppositeSign = (sign: ZodiacSign) => SIGNS[(SIGNS.indexOf(sign) + 6) % 12];

export function domicileRuler(sign: ZodiacSign): TraditionalPlanet {
  const ruler = TRADITIONAL_PLANETS.find(planet => DOMICILES[planet].includes(sign));
  if (!ruler) throw new RangeError(`unknown zodiac sign: ${sign}`);
  return ruler;
}

export function exaltationRuler(sign: ZodiacSign): TraditionalPlanet | null {
  return TRADITIONAL_PLANETS.find(planet => EXALTATIONS[planet] === sign) ?? null;
}

export function essentialDignityRulers(sign: ZodiacSign, degree: number): Readonly<EssentialDignityRulers> {
  checkedDegree(degree);
  const triplicity = TRIPLICITIES[ELEMENT_BY_SIGN[sign]];
  return Object.freeze({
    sign, degree, domicile: domicileRuler(sign), exaltation: exaltationRuler(sign),
    triplicity, bound: egyptianBoundRuler(sign, degree), face: chaldeanFaceRuler(sign, degree),
  });
}

export function egyptianBoundRuler(sign: ZodiacSign, degree: number): TraditionalPlanet {
  checkedDegree(degree);
  return EGYPTIAN_BOUNDS[sign].find(([end]) => degree < end)![1];
}

export function chaldeanFaceRuler(sign: ZodiacSign, degree: number): TraditionalPlanet {
  checkedDegree(degree);
  const decan = Math.min(2, Math.floor(degree / 10));
  return CHALDEAN_FACES[(SIGNS.indexOf(sign) * 3 + decan) % CHALDEAN_FACES.length];
}

export function evaluateEssentialDignity(input: EssentialDignityInput): Readonly<EssentialDignityResult> {
  checkedDegree(input.degree);
  if (!TRADITIONAL_PLANETS.includes(input.planet)) throw new RangeError(`unknown traditional planet: ${input.planet}`);
  const exaltation = EXALTATIONS[input.planet];
  const rulers = TRIPLICITIES[ELEMENT_BY_SIGN[input.sign]];
  const triplicity = rulers[input.sect] === input.planet ? input.sect
    : rulers.participating === input.planet ? 'participating' : null;
  const boundRuler = egyptianBoundRuler(input.sign, input.degree);
  const faceRuler = chaldeanFaceRuler(input.sign, input.degree);
  return Object.freeze({
    planet: input.planet, sign: input.sign,
    domicile: DOMICILES[input.planet].includes(input.sign),
    detriment: DOMICILES[input.planet].some(sign => oppositeSign(sign) === input.sign),
    exaltation: exaltation === input.sign,
    fall: exaltation !== undefined && oppositeSign(exaltation) === input.sign,
    triplicity, bound: boundRuler === input.planet, face: faceRuler === input.planet,
    boundRuler, faceRuler,
  });
}

/**
 * Evaluates a compact set of traditional planetary conditions without assigning
 * a synthetic score. Solar thresholds are explicit: 17′ for cazimi, 8°30′ for
 * combustion, and 17° for under the beams.
 */
export function evaluateTraditionalPlanetCondition(
  input: TraditionalPlanetConditionInput,
): Readonly<TraditionalPlanetConditionResult> {
  if (!TRADITIONAL_PLANETS.includes(input.planet)) throw new RangeError(`unknown traditional planet: ${input.planet}`);
  for (const [name, value] of Object.entries({
    longitudeDeg: input.longitudeDeg,
    sunLongitudeDeg: input.sunLongitudeDeg,
    longitudeSpeedDegPerDay: input.longitudeSpeedDegPerDay,
  })) if (!Number.isFinite(value)) throw new RangeError(`${name} must be finite`);
  const signedSeparation = signedAngularDifference(input.longitudeDeg, input.sunLongitudeDeg);
  const solarSeparationDeg = Math.abs(signedSeparation);
  const solarThresholds = checkedSolarThresholds(input.solarThresholds ?? DEFAULT_SOLAR_CONDITION_THRESHOLDS);
  const solarPhase: SolarPhase = Math.abs(signedSeparation) < 1e-12 ? 'conjunct'
    : signedSeparation < 0 ? 'oriental' : 'occidental';
  const naturalSect = input.planet === 'mercury'
    ? solarPhase === 'conjunct' ? null : solarPhase === 'oriental' ? 'day' : 'night'
    : ['sun', 'jupiter', 'saturn'].includes(input.planet) ? 'day' : 'night';
  const sect: SectCondition = naturalSect === null ? 'common'
    : naturalSect === input.sect ? 'in-sect' : 'out-of-sect';
  const solarCondition: SolarCondition | null = input.planet === 'sun' ? null
    : solarSeparationDeg <= solarThresholds.cazimiDeg ? 'cazimi'
    : solarSeparationDeg <= solarThresholds.combustDeg ? 'combust'
    : solarSeparationDeg <= solarThresholds.underBeamsDeg ? 'under-beams' : 'free';
  return Object.freeze({
    planet: input.planet, sect, retrograde: input.longitudeSpeedDegPerDay < 0,
    solarPhase: input.planet === 'sun' ? null : solarPhase,
    solarCondition, solarSeparationDeg: input.planet === 'sun' ? null : solarSeparationDeg,
    solarThresholds,
  });
}

function checkedSolarThresholds(input: Readonly<SolarConditionThresholds>) {
  const result = Object.freeze({ ...input });
  if (![result.cazimiDeg, result.combustDeg, result.underBeamsDeg]
    .every(value => Number.isFinite(value) && value >= 0 && value <= 180)) {
    throw new RangeError('solar condition thresholds must be finite and in [0, 180] degrees');
  }
  if (result.cazimiDeg > result.combustDeg || result.combustDeg > result.underBeamsDeg) {
    throw new RangeError('solar condition thresholds must satisfy cazimi <= combust <= underBeams');
  }
  return result;
}

function checkedDegree(degree: number) {
  if (!Number.isFinite(degree) || degree < 0 || degree >= 30) {
    throw new RangeError('degree must be finite and in [0, 30)');
  }
}

function signedAngularDifference(longitudeDeg: number, referenceDeg: number) {
  return ((longitudeDeg - referenceDeg + 540) % 360 + 360) % 360 - 180;
}

export interface ReceptionPoint {
  id: TraditionalPlanet;
  sign: ZodiacSign;
  degree: number;
}

export interface MutualReception {
  planet1: TraditionalPlanet;
  planet2: TraditionalPlanet;
  planet1ReceivedByPlanet2: readonly ('domicile' | 'exaltation' | 'triplicity' | 'bound' | 'face')[];
  planet2ReceivedByPlanet1: readonly ('domicile' | 'exaltation' | 'triplicity' | 'bound' | 'face')[];
}

export function findMutualReceptions(points: readonly ReceptionPoint[], sect: Sect): readonly Readonly<MutualReception>[] {
  const byId = new Map(points.map(point => [point.id, point]));
  if (byId.size !== points.length) throw new RangeError('reception point IDs must be unique');
  const results: Readonly<MutualReception>[] = [];
  for (let left = 0; left < points.length; left += 1) {
    for (let right = left + 1; right < points.length; right += 1) {
      const first = points[left], second = points[right];
      const planet1ReceivedByPlanet2 = dignitiesHeldBy(first, second.id, sect);
      const planet2ReceivedByPlanet1 = dignitiesHeldBy(second, first.id, sect);
      if (planet1ReceivedByPlanet2.length && planet2ReceivedByPlanet1.length) results.push(Object.freeze({
        planet1: first.id, planet2: second.id,
        planet1ReceivedByPlanet2: Object.freeze(planet1ReceivedByPlanet2),
        planet2ReceivedByPlanet1: Object.freeze(planet2ReceivedByPlanet1),
      }));
    }
  }
  return Object.freeze(results);
}

function dignitiesHeldBy(position: ReceptionPoint, ruler: TraditionalPlanet, sect: Sect) {
  const dignity = evaluateEssentialDignity({ planet: ruler, sign: position.sign, degree: position.degree, sect });
  return (['domicile', 'exaltation', 'triplicity', 'bound', 'face'] as const)
    .filter(kind => kind === 'triplicity' ? dignity.triplicity !== null : dignity[kind]);
}
