import { JulianTime } from 'js-ephemeris-lite/time';
import { calculateWesternChart, type WesternChart, type WesternChartInput } from './chart.js';
import { compareWesternCharts } from './comparison.js';
import { detectAspects, type AspectDefinition } from './aspects.js';
import { zodiacPosition } from './zodiac.js';
import { lunarPointState } from './lunar-points.js';
import { trueOfDateToSiderealVector } from './sidereal.js';

const YEAR = 365.242189;
const MONTH = 27.32158218;
const norm = (x: number) => ((x % 360) + 360) % 360;

export function calculateTransit(natal: WesternChart, input: WesternChartInput) {
  const chart = calculateWesternChart({ ...input, zodiac: input.zodiac ?? natal.zodiac });
  return { chart, comparison: compareWesternCharts(natal, chart, input.aspects === false ? [] : input.aspects) };
}

export interface ProgressionInput extends Omit<WesternChartInput, 'time'> {
  natalTime: JulianTime;
  targetTime: JulianTime;
}

function progress(input: ProgressionInput, period: number, unit: number, continuous: boolean) {
  const { natalTime, targetTime, ...options } = input;
  let count = (targetTime.jdTT - natalTime.jdTT) / period;
  if (!continuous) {
    // Subtraction of rounded JDs can undershoot an exact anniversary.
    count = Math.floor(count);
    if (targetTime.jdTT < natalTime.jdTT + count * period) count--;
    else if (targetTime.jdTT >= natalTime.jdTT + (count + 1) * period) count++;
  }
  const time = JulianTime.fromTT(natalTime.jdTT + count * unit);
  return { time, targetTime, chart: calculateWesternChart({ ...options, time }) };
}

/** One ephemeris day per tropical year. Chart speeds use ephemeris days. */
export function calculateSecondaryProgression(input: ProgressionInput) {
  return progress(input, YEAR, 1, true);
}

export function calculateTertiaryProgression(input: ProgressionInput & {
  mode?: 'I' | 'II'; continuous?: boolean;
}) {
  const { mode = 'I', continuous = false, ...options } = input;
  if (mode !== 'I' && mode !== 'II') throw new RangeError('unknown tertiary method');
  return mode === 'I' ? progress(options, MONTH, 1, continuous) : progress(options, YEAR, MONTH, continuous);
}

/** Symbolic longitude maps are not physical charts: no invented velocities or distances. */
function project(chart: WesternChart, map: (angle: number) => number, aspects?: readonly AspectDefinition[]) {
  const points = [...chart.points, ...chart.parts].map(({ id, longitudeDeg }) => {
    const angle = norm(map(longitudeDeg));
    return { id, longitudeDeg: angle, ...zodiacPosition(angle) };
  });
  return { points, aspects: detectAspects(points, aspects),
    ascendantDeg: norm(map(chart.houses.ascendantDeg)),
    midheavenDeg: norm(map(chart.houses.midheavenDeg)) };
}

export function calculateHarmonic(chart: WesternChart, order: number, aspects?: readonly AspectDefinition[]) {
  if (!Number.isSafeInteger(order) || order < 1) throw new RangeError('positive integer harmonic required');
  // Multiplying the cusps can collapse all twelve onto one degree.
  return { order, ...project(chart, lon => lon * order, aspects) };
}

function rotate(chart: WesternChart, arcDeg: number, aspects?: readonly AspectDefinition[]) {
  const map = (x: number) => x + arcDeg;
  return { arcDeg, ...project(chart, map, aspects),
    cuspsDeg: chart.houses.cuspsDeg.map(x => norm(map(x))) };
}

export function calculateSolarArc(input: ProgressionInput) {
  const { natalTime, targetTime, ...options } = input;
  const natal = calculateWesternChart({ ...options, time: natalTime });
  const sun = { ...options, targets: ['sun'] as const, parts: [], aspects: false as const };
  const start = calculateWesternChart({ ...sun, time: natalTime }).points[0];
  const progressed = calculateSecondaryProgression({ ...sun, natalTime, targetTime });
  const arc = norm(progressed.chart.points[0].longitudeDeg - start.longitudeDeg);
  return { progressedTime: progressed.time, ...rotate(natal, arc, options.aspects === false ? [] : options.aspects) };
}

export function calculateDraconic(chart: WesternChart, node: 'true-node' | 'mean-node' = 'true-node') {
  if (node !== 'true-node' && node !== 'mean-node') throw new RangeError('ascending node required');
  const jd = chart.time.jdTT;
  const existing = chart.points.find(p => p.id === node);
  let lon = existing?.longitudeDeg ?? lunarPointState(node, jd).longitudeDeg;
  if (!existing && chart.zodiac !== 'tropical') {
    const a = lon * Math.PI / 180;
    const [x,y] = trueOfDateToSiderealVector([Math.cos(a), Math.sin(a), 0], chart.zodiac, jd);
    lon = norm(Math.atan2(y, x) * 180 / Math.PI);
  }
  return { node, ...rotate(chart, -lon) };
}
