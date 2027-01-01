import { meanEclipticOfDateMatrix } from 'js-ephemeris-lite/coordinates';

const DEG = Math.PI / 180;
const GAUSSIAN_GRAVITATIONAL_CONSTANT = 0.01720209895;

export interface KeplerianElements {
  id: string;
  name?: string;
  epochJdTT: number;
  semiMajorAxisAu: number;
  eccentricity: number;
  inclinationDeg: number;
  ascendingNodeDeg: number;
  argumentOfPeriapsisDeg: number;
  meanAnomalyDeg: number;
  meanMotionDegPerDay?: number;
  /** Mean ecliptic/equinox used by the angular elements. J2000 when omitted. */
  equinoxJdTT?: number;
}

export interface ExternalEphemerisTarget {
  readonly kind: string;
  readonly id: string;
  readonly name: string;
  heliocentricPosition(jdTT: number): readonly [number, number, number];
  heliocentricState(jdTT: number): Readonly<{
    position: readonly [number, number, number];
    velocity: readonly [number, number, number];
  }>;
}

export interface KeplerianTarget extends ExternalEphemerisTarget {
  readonly kind: 'keplerian';
  readonly elements: Readonly<KeplerianElements>;
}

function eccentricAnomaly(mean: number, eccentricity: number): number {
  if (!Number.isFinite(mean)) throw new RangeError('invalid mean anomaly');
  // E - e sin(E) is increasing for elliptic orbits and |E - M| <= e.
  const m = Math.atan2(Math.sin(mean), Math.cos(mean));
  let lo = m - eccentricity, hi = m + eccentricity, value = m;
  for (let i = 0; i < 80; i++) {
    const residual = value - eccentricity * Math.sin(value) - m;
    const delta = residual / (1 - eccentricity * Math.cos(value));
    if (Math.abs(delta) <= 1e-14 || hi - lo <= 1e-14) return value;
    if (residual > 0) hi = value;
    else lo = value;
    const next = value - delta;
    value = next > lo && next < hi ? next : (lo + hi) / 2;
  }
  throw new RangeError('Kepler equation did not converge');
}

export function keplerianBody(input: KeplerianElements): KeplerianTarget {
  const elements = Object.freeze({ ...input });
  for (const [name, value] of Object.entries(elements)) {
    if (name !== 'id' && name !== 'name' && value !== undefined && !Number.isFinite(value)) {
      throw new TypeError(`${name} must be finite`);
    }
  }
  if (!elements.id) throw new TypeError('id must not be empty');
  if (!(elements.semiMajorAxisAu > 0)) throw new RangeError('semiMajorAxisAu must be positive');
  if (!(elements.eccentricity >= 0 && elements.eccentricity < 1)) throw new RangeError('only elliptic orbits are supported');
  const equinoxToJ2000 = elements.equinoxJdTT === undefined ? undefined
    : transpose(meanEclipticOfDateMatrix(elements.equinoxJdTT));
  const position = (jdTT: number): readonly [number, number, number] => {
    if (!Number.isFinite(jdTT)) throw new TypeError('jdTT must be finite');
    const meanMotion = elements.meanMotionDegPerDay === undefined
      ? GAUSSIAN_GRAVITATIONAL_CONSTANT / Math.pow(elements.semiMajorAxisAu, 1.5)
      : elements.meanMotionDegPerDay * DEG;
    const mean = elements.meanAnomalyDeg * DEG + meanMotion * (jdTT - elements.epochJdTT);
    const anomaly = eccentricAnomaly(mean, elements.eccentricity);
    const x = elements.semiMajorAxisAu * (Math.cos(anomaly) - elements.eccentricity);
    const y = elements.semiMajorAxisAu * Math.sqrt(1 - elements.eccentricity ** 2) * Math.sin(anomaly);
    const node = elements.ascendingNodeDeg * DEG;
    const peri = elements.argumentOfPeriapsisDeg * DEG;
    const inc = elements.inclinationDeg * DEG;
    const cn = Math.cos(node), sn = Math.sin(node), cp = Math.cos(peri), sp = Math.sin(peri);
    const ci = Math.cos(inc), si = Math.sin(inc);
    const inElementFrame = [
      (cn * cp - sn * sp * ci) * x + (-cn * sp - sn * cp * ci) * y,
      (sn * cp + cn * sp * ci) * x + (-sn * sp + cn * cp * ci) * y,
      sp * si * x + cp * si * y,
    ] as [number, number, number];
    return Object.freeze(equinoxToJ2000
      ? transform(equinoxToJ2000, inElementFrame)
      : inElementFrame);
  };
  return Object.freeze({
    kind: 'keplerian' as const,
    id: elements.id,
    name: elements.name ?? elements.id,
    elements,
    heliocentricPosition: position,
    heliocentricState(jdTT: number) {
      const step = 0.001;
      const current = position(jdTT), before = position(jdTT - step), after = position(jdTT + step);
      return Object.freeze({
        position: current,
        velocity: Object.freeze(after.map((value, i) => (value - before[i]) / (2 * step)) as [number, number, number]),
      });
    },
  });
}

function transpose(matrix: readonly (readonly number[])[]) {
  return matrix[0].map((_, column) => matrix.map(row => row[column]));
}

function transform(matrix: readonly (readonly number[])[], vector: readonly number[]): [number, number, number] {
  return matrix.map(row => row.reduce((sum, value, index) => sum + value * vector[index], 0)) as [number, number, number];
}
