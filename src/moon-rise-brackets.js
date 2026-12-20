// Taiyin's daily nine-point diurnal basis, adapted to
// count every crossing in one UTC/UT1-day interval using the old exact grid.
const DEG = Math.PI / 180;
const GUARD = .2 * DEG;
const EDGE = 120 / 86400;
const SIZE = 9, SCAN = 144;
function basis(x) {
  const w = 2 * Math.PI * 1.00273790935, c = Math.cos(w * x), s = Math.sin(w * x), x2 = x * x;
  return [1, x, x2, c, s, x * c, x * s, x2 * c, x2 * s];
}
function fitDailyCurve(matrix) {
  for (let i = 0; i < SIZE; ++i) {
    let p = i;
    for (let j = i + 1; j < SIZE; ++j) if (Math.abs(matrix[j][i]) > Math.abs(matrix[p][i])) p = j;
    if (!(Math.abs(matrix[p][i]) > 1e-13)) return null;
    [matrix[i], matrix[p]] = [matrix[p], matrix[i]];
    const divisor = matrix[i][i];
    for (let j = i; j <= SIZE; ++j) matrix[i][j] /= divisor;
    for (let r = 0; r < SIZE; ++r) {
      if (r === i) continue;
      const factor = matrix[r][i];
      for (let j = i; j <= SIZE; ++j) matrix[r][j] -= factor * matrix[i][j];
    }
  }
  return matrix.map(row => row[SIZE]);
}

export function tryDailyMoonCrossings(start, horizon, limbSign, observer, refract, at, altitude, angularRadius, applyRefraction, searchCrossings) {
  // Terrestrial sites and near-horizon events only. The old algorithm remains
  // authoritative outside this smooth daily proxy's domain (no source change).
  if (Math.abs(observer.latitudeDeg) > 65 || Math.abs(horizon) > 2 || observer.heightMeters < -1000 || observer.heightMeters > 100000) return null;
  let target = horizon * DEG;
  if (refract) {
    const scale = observer.pressureMbar / 1010 * (283 / (273 + observer.temperatureCelsius));
    const corrected = x => x + applyRefraction(x, observer);
    let a = -.9 * DEG, b = 3 * DEG;
    // Keep the threshold on the monotonic Bennett branch, strictly above
    // its low-altitude discontinuity. Unusual atmospheres use the old scan.
    if (!(scale >= 0 && scale <= 2 && corrected(-DEG) < target && corrected(a) < target && target < corrected(b))) return null;
    for (let i = 0; i < 27; ++i) {
      const m = (a + b) * .5;
      if (corrected(m) < target) a = m; else b = m;
    }
    target = (a + b) * .5;
  }
  const proxy = t => {
    const p = at(start + t);
    return Math.sin(p.geometricAltitudeDeg * DEG) - Math.sin(target - limbSign * angularRadius(p));
  };
  const left = proxy(0), right = proxy(1);
  if (Math.abs(left) < GUARD || Math.abs(right) < GUARD) return null;
  const matrix = Array.from({ length: SIZE }, (_, i) => {
    const t = (i + .5) / SIZE;
    return [...basis(t - .5), proxy(t)];
  });
  const coefficients = fitDailyCurve(matrix);
  if (!coefficients) return null;
  const fit = t => basis(t - .5).reduce((sum, x, i) => sum + x * coefficients[i], 0);
  const a0 = fit(0), a1 = fit(1);
  if (Math.abs(a0) < GUARD || Math.abs(a1) < GUARD || Math.abs(left - a0) > 2 * GUARD || Math.abs(right - a1) > 2 * GUARD) return null;
  const brackets = [];
  let prev = a0, previousSlope = 0;
  for (let i = 1; i <= SCAN; ++i) {
    const t = i / SCAN, y = fit(t), slope = (y - prev) * SCAN;
    if (i > 1 && slope * previousSlope <= 0) {
      // Verify each proxy extremum independently; a grazing or unreliable
      // turning point requires the original extrema-aware scan.
      const real = proxy((i - 1) / SCAN);
      if (Math.abs(prev) < GUARD || Math.abs(real) < GUARD || Math.abs(real - prev) > GUARD) return null;
    }
    if ((y < 0) !== (prev < 0)) {
      if (Math.abs(slope) < .5) return null;
      let a = (i - 1) / SCAN, b = t;
      for (let k = 0; k < 18; ++k) {
        const m = (a + b) / 2;
        if ((fit(m) < 0) === (prev < 0)) a = m; else b = m;
      }
      if (a < EDGE || b > 1 - EDGE) return null;
      // Match lite's existing grid arithmetic exactly, not the C++ split-JD grid.
      const lo = start + (i - 1) / SCAN, hi = start + i / SCAN;
      const fl = altitude(lo), fh = altitude(hi);
      if (fl === 0 || fh === 0 || (fl < 0) === (fh < 0) || (fl < 0) !== (prev < 0)) return null;
      brackets.push({ lo, hi, rising: fl < 0 });
    }
    prev = y; previousSlope = slope;
  }
  if (!brackets.length) return null; // 'always above/below' and tangent require old scan.
  const rises = [], sets = [];
  for (const { lo, hi, rising } of brackets) {
    const roots = searchCrossings(altitude, lo, hi, { stepDays: 1 / SCAN });
    if (roots.length !== 1) return null;
    const t = roots[0].time;
    if (Math.abs(altitude(t)) > 1e-4 || (altitude(t + 1e-5) > altitude(t - 1e-5)) !== rising) return null;
    (rising ? rises : sets).push(t);
  }
  return { rises, sets, altitudeState: 'crosses' };
}
