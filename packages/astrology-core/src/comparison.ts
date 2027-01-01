import { detectAspects, MAJOR_ASPECTS, type AspectDefinition } from './aspects.js';
import type { WesternChart } from './chart.js';
import { housePosition, housePositionFromEcliptic } from './houses.js';
import { iau2000bNutation } from 'js-ephemeris-lite/coordinates';

export interface CrossChartAspect {
  basePoint: string;
  overlayPoint: string;
  aspect: string;
  angleDeg: number;
  separationDeg: number;
  orbDeg: number;
  applying: boolean | null;
}

export interface OverlayHousePlacement {
  point: string;
  house: number;
  houseFraction: number;
}

export interface WesternChartComparison {
  crossAspects: readonly Readonly<CrossChartAspect>[];
  overlayPlacements: readonly Readonly<OverlayHousePlacement>[];
}

function sameZodiac(a: WesternChart['zodiac'], b: WesternChart['zodiac']) {
  if (a === 'tropical' || b === 'tropical') return a === b;
  const p = a.referencePlane, q = b.referencePlane;
  if (a.precession !== b.precession || p.kind !== q.kind) return false;
  if ('referenceJdTT' in p && (!('referenceJdTT' in q) || p.referenceJdTT !== q.referenceJdTT)) return false;
  const x = a.ayanamsha, y = b.ayanamsha;
  if (typeof x === 'string' || typeof y === 'string') return x === y;
  return x.referenceJdTT === y.referenceJdTT && x.offsetDeg === y.offsetDeg;
}

/**
 * Compares two already-calculated charts. The base chart supplies the houses;
 * the overlay chart supplies transiting, progressed, return, or partner points.
 */
export function compareWesternCharts(
  base: WesternChart,
  overlay: WesternChart,
  aspects: readonly AspectDefinition[] = MAJOR_ASPECTS,
  motion: 'fixed-base' | 'both' | 'static' = 'fixed-base',
): Readonly<WesternChartComparison> {
  if (!sameZodiac(base.zodiac, overlay.zodiac)) {
    throw new RangeError('compare charts in the same zodiac and reference plane');
  }
  const baseEntries = [...base.points, ...base.parts];
  const overlayEntries = [...overlay.points, ...overlay.parts];
  const baseByKey = new Map<string, string>();
  const overlayByKey = new Map<string, string>();
  const points = [
    ...baseEntries.map((point, index) => {
      const key = `base:${index}`;
      baseByKey.set(key, point.id);
      return { id: key, longitudeDeg: point.longitudeDeg,
        longitudeSpeedDegPerDay: motion !== 'both' ? 0 :
          'longitudeSpeedDegPerDay' in point ? point.longitudeSpeedDegPerDay : undefined };
    }),
    ...overlayEntries.map((point, index) => {
      const key = `overlay:${index}`;
      overlayByKey.set(key, point.id);
      return { id: key, longitudeDeg: point.longitudeDeg,
        longitudeSpeedDegPerDay: motion !== 'static' && 'longitudeSpeedDegPerDay' in point
          ? point.longitudeSpeedDegPerDay : undefined };
    }),
  ];
  const crossAspects = detectAspects(points, aspects)
    .filter(aspect => baseByKey.has(aspect.point1) && overlayByKey.has(aspect.point2))
    .map(aspect => Object.freeze({
      basePoint: baseByKey.get(aspect.point1)!, overlayPoint: overlayByKey.get(aspect.point2)!,
      aspect: aspect.aspect, angleDeg: aspect.angleDeg, separationDeg: aspect.separationDeg,
      orbDeg: aspect.orbDeg, applying: aspect.applying,
    }));
  const overlayPlacements = overlayEntries.map(point => {
    const placement = base.housePlacement === 'geometric' && 'tropicalLongitudeDeg' in point
      ? housePositionFromEcliptic({
          armcDeg: base.houses.armcDeg, system: base.houses.resolvedSystem,
          latitudeDeg: base.location.latitudeDeg,
          trueObliquityDeg: iau2000bNutation(base.time.jdTT).trueObliquity * 180 / Math.PI,
          longitudeDeg: point.tropicalLongitudeDeg, eclipticLatitudeDeg: point.tropicalLatitudeDeg,
        })
      : housePosition(base.houses, point.longitudeDeg);
    return Object.freeze({ point: point.id, house: placement.house, houseFraction: placement.fraction });
  });
  return Object.freeze({
    crossAspects: Object.freeze(crossAspects),
    overlayPlacements: Object.freeze(overlayPlacements),
  });
}
