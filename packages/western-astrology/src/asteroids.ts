import { ASTEROID, asteroidHeliocentricPosition, type Asteroid } from 'asteroid-ephemeris-lite';
import type { ExternalEphemerisTarget } from 'astrology-core-lite';

export { ASTEROID };

export function asteroid(body: Asteroid): ExternalEphemerisTarget {
  if (!Object.values(ASTEROID).includes(body)) throw new RangeError(`unknown lightweight asteroid: ${body}`);
  const position = (jdTT: number) => asteroidHeliocentricPosition(body, jdTT) as [number, number, number];
  return Object.freeze({
    kind: 'asteroid',
    id: `asteroid:${body === 'lilith_1181' ? '1181' : body}`,
    name: body === 'lilith_1181' ? 'Lilith 1181' : body[0].toUpperCase() + body.slice(1),
    heliocentricPosition: position,
    heliocentricState(jdTT: number) {
      const step = 0.001;
      const current = position(jdTT), before = position(jdTT - step), after = position(jdTT + step);
      return Object.freeze({
        position: Object.freeze(current),
        velocity: Object.freeze(after.map((value, i) => (value - before[i]) / (2 * step)) as [number, number, number]),
      });
    },
  });
}
