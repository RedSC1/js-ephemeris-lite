import { keplerianBody, type ExternalEphemerisTarget } from 'astrology-core-lite';

// James Neely, Matrix Magazine VII (1980), Table I, p. 8.
// Same fixed J1900 mean ecliptic and Gaussian motion as Taiyin's
// extras/hamburg-neely/generate.cpp. The node does not precess twice.
const J1900 = 2415020;

export const HAMBURG_POINT_IDS = Object.freeze([
  'cupido', 'hades', 'zeus', 'kronos',
  'apollon', 'admetos', 'vulkanus', 'poseidon',
] as const);

export type HamburgPointId = typeof HAMBURG_POINT_IDS[number];

export const HAMBURG_HISTORICAL_MODEL = Object.freeze({
  id: 'hamburg-neely',
  name: 'James Neely (1980)',
  hypothetical: true,
  epochJdTT: J1900,
  equinoxJdTT: J1900,
} as const);

// a (AU), e, inclination, argument of perihelion, mean anomaly, ascending node (degrees).
const ORBITS = {
  cupido: [40.99837, 0.00460, 1.0833, 171.4333, 163.7409, 129.8325],
  hades: [50.66744, 0.00245, 1.0500, 148.1796, 27.6496, 161.3339],
  zeus: [59.21436, 0.00120, 0.0000, 299.0440, 165.1232, 0.0000],
  kronos: [64.81690, 0.00305, 0.0000, 208.8801, 169.0193, 0.0000],
  apollon: [70.29949, 0.00000, 0.0000, 138.0533, 0.0000, 0.0000],
  admetos: [73.62765, 0.00000, 0.0000, 351.3350, 0.0000, 0.0000],
  vulkanus: [77.25568, 0.00000, 0.0000, 55.8983, 0.0000, 0.0000],
  poseidon: [83.66907, 0.00000, 0.0000, 165.5163, 0.0000, 0.0000],
} as const satisfies Record<HamburgPointId, readonly [number, number, number, number, number, number]>;

export interface HamburgPointTarget extends ExternalEphemerisTarget {
  readonly kind: 'hamburg-hypothetical';
  readonly hamburgId: HamburgPointId;
  readonly glyphId: HamburgPointId;
  readonly modelId: typeof HAMBURG_HISTORICAL_MODEL.id;
  readonly hypothetical: true;
}

const TARGETS = new Map<HamburgPointId, HamburgPointTarget>();

/** Returns one immutable target from the explicit historical model above. */
export function hamburgPoint(id: HamburgPointId): HamburgPointTarget {
  if (!HAMBURG_POINT_IDS.includes(id)) {
    throw new RangeError(`unknown Hamburg hypothetical point: ${id}`);
  }
  const cached = TARGETS.get(id);
  if (cached) return cached;
  const [semiMajorAxisAu, eccentricity, inclinationDeg, argumentOfPeriapsisDeg,
    meanAnomalyDeg, ascendingNodeDeg] = ORBITS[id];
  const orbit = keplerianBody({
    id: `hamburg:${id}`,
    name: id[0].toUpperCase() + id.slice(1),
    epochJdTT: J1900,
    equinoxJdTT: J1900,
    semiMajorAxisAu, eccentricity, inclinationDeg, ascendingNodeDeg,
    argumentOfPeriapsisDeg, meanAnomalyDeg,
    meanMotionDegPerDay: 0.9856076686 / semiMajorAxisAu ** 1.5,
  });
  const target: HamburgPointTarget = Object.freeze({
    kind: 'hamburg-hypothetical',
    id: orbit.id,
    name: orbit.name,
    hamburgId: id,
    glyphId: id,
    modelId: HAMBURG_HISTORICAL_MODEL.id,
    hypothetical: true,
    heliocentricPosition: orbit.heliocentricPosition,
    heliocentricState: orbit.heliocentricState,
  });
  TARGETS.set(id, target);
  return target;
}

export const HAMBURG_POINTS = Object.freeze(HAMBURG_POINT_IDS.map(hamburgPoint));
