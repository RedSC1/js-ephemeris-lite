import { icrfEquatorialToJ2000Ecliptic, iau2000bNutation, meanEclipticOfDateMatrix,
  type CoordinateVector3 } from 'js-ephemeris-lite/coordinates';
import { meanEclipticToIcrf } from './sidereal.js';
import { meanApogeeDirection } from './lunar-points.js';
import { intervals as segments, segmentAt } from './apogee-data.js';

const ARC = Math.PI / 648000, TAU = 2 * Math.PI;
const anomaly = [485868.249036, 1717915923.2178, 31.8792, 0.051635, -0.00024470];
const argumentsIers = [
  [1072260.703692, 1602961601.2090, -6.3706, 0.006593, -0.00003169],
  [1287104.793048, 129596581.0481, -0.5532, 0.000136, -0.00001149],
  anomaly,
  [335779.526232, 1739527262.8478, -12.7512, -0.001037, 0.00000417],
];
function argument(jd: number, [a,b,c,d,e]: number[]) {
  const t = (jd - 2451545) / 36525;
  return (a + t * (b + t * (c + t * (d + t * e)))) * ARC;
}

// Four series per interval: event time, east, north, distance.
function fit(jd: number, kind: number) {
  const args = argumentsIers.map(coefs => argument(jd, coefs) % TAU);
  function evaluate(index: number) {
    const segment = segmentAt(index);
    const x = (jd - segment[2]) / segment[3];
    const start = 4 + kind * 132;
    const [a,b,c,d] = segment.slice(start, start + 4);
    let sum = a + x * (b + x * (c + d * x));
    for (let k = start + 4; k < start + 132; k += 8) {
      const phase = args.reduce((v, arg, i) => v + arg * segment[k + i], 0);
      const s = Math.sin(phase), co = Math.cos(phase);
      sum += segment[k+4]*s + segment[k+5]*co + x*(segment[k+6]*s + segment[k+7]*co);
    }
    return sum;
  }
  const blend = 18262.5;
  for (let i = 1; i < segments.length; ++i) {
    const offset = jd - segments[i][0];
    if (offset < -blend) return evaluate(i - 1);
    if (offset <= blend) {
      const u = (offset + blend) / (2 * blend), left = evaluate(i - 1);
      return left + u * u * (3 - 2 * u) * (evaluate(i) - left);
    }
  }
  return evaluate(segments.length - 1);
}

function event(index: number) {
  const target = Math.PI + TAU * index;
  const [a,b,c,d,e] = anomaly;
  let jd = 2451545 + (target - a * ARC) * 36525 / (b * ARC);
  for (let i = 0; i < 8; ++i) {
    const t = (jd - 2451545) / 36525;
    const rate = (b + t * (2*c + t * (3*d + t * 4*e))) * ARC / 36525;
    jd -= (argument(jd, anomaly) - target) / rate;
  }
  jd += fit(jd, 0);
  const v = meanApogeeDirection(jd);
  const xy = Math.hypot(v[0], v[1]);
  const east = [-v[1]/xy, v[0]/xy, 0];
  const north = [-v[2]*east[1], v[2]*east[0], xy];
  const x = fit(jd, 1), y = fit(jd, 2), angle = Math.hypot(x,y);
  const scale = angle > 1e-12 ? Math.sin(angle)/angle : 1;
  const dir = meanEclipticToIcrf(v.map((n,i) =>
    n * Math.cos(angle) + (east[i]*x + north[i]*y)*scale), jd);
  const distance = fit(jd, 3) / Math.hypot(...dir);
  if (!(distance > 0)) throw new RangeError('invalid fitted apogee');
  return { jd, r: dir.map(n => n * distance) };
}

/** DE441 interpolated apogee. The four events are interpolated in inertial space. */
export function fittedLilithState(jdTT: number) {
  if (!Number.isFinite(jdTT) || jdTT < segments[0][0] || jdTT > segments[segments.length-1][1])
    throw new RangeError('outside DE441 apogee fit');
  const seed = Math.floor((argument(jdTT, anomaly) - Math.PI) / TAU);
  let lo = seed, hi = seed;
  if (event(seed).jd > jdTT) {
    for (let step = 1; event(lo).jd > jdTT; step *= 2) { hi = lo; lo = seed - step; }
  } else {
    for (let step = 1; event(hi).jd <= jdTT; step *= 2) { lo = hi; hi = seed + step; }
  }
  while (hi > lo + 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (event(mid).jd <= jdTT) lo = mid;
    else hi = mid;
  }
  const [p,l,r,n] = [lo-1,lo,hi,hi+1].map(event);
  const duration = r.jd - l.jd;
  function position(jd: number) {
    const u = (jd - l.jd) / duration, u2 = u*u, u3 = u2*u;
    const xyz = l.r.map((v,i) => (2*u3-3*u2+1)*v
      + (u3-2*u2+u)*duration*(r.r[i]-p.r[i])/(r.jd-p.jd)
      + (3*u2-2*u3)*r.r[i] + (u3-u2)*duration*(n.r[i]-v)/(n.jd-l.jd)) as CoordinateVector3;
    const ecl = icrfEquatorialToJ2000Ecliptic(xyz);
    const [x,y,z] = meanEclipticOfDateMatrix(jd).map(row =>
      row.reduce((v,c,i) => v + c * ecl[i], 0));
    const lon = Math.atan2(y,x) + iau2000bNutation(jd).dpsi;
    return { longitudeDeg: (lon*180/Math.PI+360)%360,
      latitudeDeg: Math.atan2(z,Math.hypot(x,y))*180/Math.PI };
  }
  const h = 0.0005, before = position(jdTT-h), after = position(jdTT+h);
  return Object.freeze({ id: 'fitted-lilith' as const, ...position(jdTT),
    longitudeSpeedDegPerDay: ((after.longitudeDeg-before.longitudeDeg+540)%360-180)/(2*h),
    latitudeSpeedDegPerDay: (after.latitudeDeg-before.latitudeDeg)/(2*h) });
}
