export interface AspectDefinition {
  id: string;
  angleDeg: number;
  orbDeg: number;
}

export interface AspectPoint {
  id: string;
  longitudeDeg: number;
  longitudeSpeedDegPerDay?: number;
}

export interface AspectResult {
  point1: string;
  point2: string;
  aspect: string;
  angleDeg: number;
  separationDeg: number;
  orbDeg: number;
  applying: boolean | null;
}

export const MAJOR_ASPECTS: readonly AspectDefinition[] = Object.freeze([
  { id: 'conjunction', angleDeg: 0, orbDeg: 8 },
  { id: 'sextile', angleDeg: 60, orbDeg: 6 },
  { id: 'square', angleDeg: 90, orbDeg: 7 },
  { id: 'trine', angleDeg: 120, orbDeg: 8 },
  { id: 'opposition', angleDeg: 180, orbDeg: 8 },
]);

export const MINOR_ASPECTS: readonly AspectDefinition[] = Object.freeze([
  { id: 'semisextile', angleDeg: 30, orbDeg: 2 },
  { id: 'semisquare', angleDeg: 45, orbDeg: 2 },
  { id: 'quintile', angleDeg: 72, orbDeg: 2 },
  { id: 'sesquiquadrate', angleDeg: 135, orbDeg: 2 },
  { id: 'biquintile', angleDeg: 144, orbDeg: 2 },
  { id: 'quincunx', angleDeg: 150, orbDeg: 3 },
]);

/**
 * Less commonly enabled harmonic aspects. The identifiers intentionally match
 * the Parhelion glyph catalog so clients can render every built-in definition
 * without substituting a generic symbol.
 */
export const HARMONIC_ASPECTS: readonly AspectDefinition[] = Object.freeze([
  { id: 'decile', angleDeg: 36, orbDeg: 1 },
  { id: 'septile', angleDeg: 360 / 7, orbDeg: 1 },
  { id: 'biseptile', angleDeg: 720 / 7, orbDeg: 1 },
  { id: 'triseptile', angleDeg: 1080 / 7, orbDeg: 1 },
  { id: 'novile', angleDeg: 40, orbDeg: 1 },
  { id: 'binovile', angleDeg: 80, orbDeg: 1 },
  { id: 'quadnovile', angleDeg: 160, orbDeg: 1 },
  { id: 'undecile', angleDeg: 360 / 11, orbDeg: 1 },
  { id: 'biundecile', angleDeg: 720 / 11, orbDeg: 1 },
  { id: 'triundecile', angleDeg: 1080 / 11, orbDeg: 1 },
  { id: 'quadriundecile', angleDeg: 1440 / 11, orbDeg: 1 },
  { id: 'quintundecile', angleDeg: 1800 / 11, orbDeg: 1 },
]);

function separation(a: number, b: number): number {
  let value = Math.abs(a - b) % 360;
  if (value > 180) value = 360 - value;
  return value;
}

export function detectAspects(
  points: readonly AspectPoint[],
  definitions: readonly AspectDefinition[] = MAJOR_ASPECTS,
): readonly AspectResult[] {
  const results: AspectResult[] = [];
  for (let left = 0; left < points.length; left += 1) {
    for (let right = left + 1; right < points.length; right += 1) {
      const a = points[left], b = points[right];
      const sep = separation(a.longitudeDeg, b.longitudeDeg);
      for (const aspect of definitions) {
        const orb = Math.abs(sep - aspect.angleDeg);
        if (orb > aspect.orbDeg) continue;
        let applying: boolean | null = null;
        if (Number.isFinite(a.longitudeSpeedDegPerDay) && Number.isFinite(b.longitudeSpeedDegPerDay)) {
          const relative = b.longitudeSpeedDegPerDay! - a.longitudeSpeedDegPerDay!;
          const delta = ((b.longitudeDeg - a.longitudeDeg) % 360 + 540) % 360 - 180;
          // The folded separation has a corner at conjunction and opposition.
          if (orb > 0 && relative !== 0) {
            const rate = sep === 0 ? Math.abs(relative) : sep === 180 ? -Math.abs(relative)
              : Math.sign(delta) * relative;
            applying = (sep - aspect.angleDeg) * rate < 0;
          }
        }
        results.push(Object.freeze({
          point1: a.id, point2: b.id, aspect: aspect.id, angleDeg: aspect.angleDeg,
          separationDeg: sep, orbDeg: orb, applying,
        }));
      }
    }
  }
  return Object.freeze(results);
}
