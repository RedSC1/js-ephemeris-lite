import { detectAspects, MAJOR_ASPECTS, type AspectDefinition } from './aspects.js';
import type { WesternChart } from './chart.js';
import { housePosition } from 'astrology-core-lite';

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

/**
 * Compares two already-calculated charts. The base chart supplies the houses;
 * the overlay chart supplies transiting, progressed, return, or partner points.
 */
export function compareWesternCharts(
  base: WesternChart,
  overlay: WesternChart,
  aspects: readonly AspectDefinition[] = MAJOR_ASPECTS,
): Readonly<WesternChartComparison> {
  const baseEntries = [...base.points, ...base.parts];
  const overlayEntries = [...overlay.points, ...overlay.parts];
  const baseByKey = new Map<string, string>();
  const overlayByKey = new Map<string, string>();
  const points = [
    ...baseEntries.map((point, index) => {
      const key = `base:${index}`;
      baseByKey.set(key, point.id);
      return { id: key, longitudeDeg: point.longitudeDeg,
        longitudeSpeedDegPerDay: 'longitudeSpeedDegPerDay' in point ? point.longitudeSpeedDegPerDay : undefined };
    }),
    ...overlayEntries.map((point, index) => {
      const key = `overlay:${index}`;
      overlayByKey.set(key, point.id);
      return { id: key, longitudeDeg: point.longitudeDeg,
        longitudeSpeedDegPerDay: 'longitudeSpeedDegPerDay' in point ? point.longitudeSpeedDegPerDay : undefined };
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
    const placement = housePosition(base.houses, point.longitudeDeg);
    return Object.freeze({ point: point.id, house: placement.house, houseFraction: placement.fraction });
  });
  return Object.freeze({
    crossAspects: Object.freeze(crossAspects),
    overlayPlacements: Object.freeze(overlayPlacements),
  });
}
