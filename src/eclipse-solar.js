// C++ cone/ellipsoid solver with shared polynomial Sun/Moon vectors.
// Five-point Newton interpolation; exact positions outside the six-hour window.
import { lunarPhaseTimeAccurate } from './calendar-events.js';
import { coneDiscriminantFast } from './eclipse-cone.js';
import { pairProvider, solveSolar, passes } from './eclipse-geometry.js';
import { B, RE, RM, RS, dot, sub, scale, add, norm, unit, cross, axisIntersection, directContact } from './eclipse-geometry.js';
import { JulianTime } from './time.js';
import { iau2000bNutation } from './coordinates.js';
import { greenwichApparentSiderealTimeRadians } from './solar-core.js';
export function vectorPolynomial(center, { halfSpan = .25, count = 5 } = {}) {
  const exact = pairProvider(), nodes = Array.from({ length: count }, (_, i) => -1 + 2 * i / (count - 1));
  const samples = nodes.map(x => exact.evaluate(center + x * halfSpan));
  const coefficients = Array.from({ length: 2 }, (_, body) => Array.from({ length: 3 }, (_, coord) => {
    const a = samples.map(p => p[body][coord]);
    for (let order = 1; order < count; order++)
      for (let i = count - 1; i >= order; i--)
        a[i] = (a[i] - a[i - 1]) / (nodes[i] - nodes[i - order]);
    return a;
  }));
  return { counts: exact.counts, evaluate(t) {
      const x = (t - center) / halfSpan;
      if (Math.abs(x) > 1)
        return exact.evaluate(t);
      return coefficients.map(body => body.map(a => {
        let v = a[count - 1];
        for (let i = count - 2; i >= 0; i--)
          v = v * (x - nodes[i]) + a[i];
        return v;
      }));
    } };
}
export function solveSolarPolynomial(k, options = {}) {
  if (!passes(k))
    return null;
  const seedTime = lunarPhaseTimeAccurate(k * 2 * Math.PI) - 2451545;
  return solveSolar(k, { cone: coneDiscriminantFast, ...options, seedTime, providerFactory: center => vectorPolynomial(center, options),
    greatestSteps: [.0625, 1 / 1440, .25 / 1440, .0625 / 1440] });
}
const DEG = Math.PI / 180;
function sidereal(t) {
  const time = JulianTime.fromTT(2451545 + t);
  return greenwichApparentSiderealTimeRadians(time.jdUT1, time.jdTT, iau2000bNutation(time.jdTT));
}
function shadowVector(e, p) {
  return add(add(scale(e.xh, -p[0] * RE), scale(e.yh, p[1] * RE)), scale(e.axis, -p[2] * RE));
}
function surface(v) { return scale(v, RE / Math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2 / (B * B))); }
function location(v, t) {
  let lon = (Math.atan2(v[1], v[0]) - sidereal(t)) / DEG;
  lon = ((lon + 180) % 360 + 360) % 360 - 180;
  return { longitudeDeg: lon, latitudeDeg: Math.atan2(v[2] / (B * B), Math.hypot(v[0], v[1])) / DEG };
}
function observerVector(t, observer) {
  const phi = observer.latitudeDeg * DEG, theta = observer.longitudeDeg * DEG + sidereal(t);
  const n = RE / Math.sqrt(1 - (1 - B * B) * Math.sin(phi) ** 2), h = (observer.heightMeters ?? 0) / 1000;
  return [(n + h) * Math.cos(phi) * Math.cos(theta), (n + h) * Math.cos(phi) * Math.sin(theta), (n * B * B + h) * Math.sin(phi)];
}
function disks(pair, position) {
  const moon = sub(pair[0], position), sun = sub(pair[1], position), md = norm(moon), sd = norm(sun);
  const separation = Math.atan2(norm(cross(moon, sun)), dot(moon, sun));
  const mr = Math.asin(RM / md), sr = Math.asin(RS / sd);
  return { separation, mr, sr, magnitude: (mr + sr - separation) / (2 * sr), sun };
}
function minimize(fn, lo, hi, tolerance = .002 / 86400) {
  const ratio = (Math.sqrt(5) - 1) / 2;
  let a = hi - ratio * (hi - lo), b = lo + ratio * (hi - lo), fa = fn(a), fb = fn(b);
  for (let i = 0; i < 64 && hi - lo > tolerance; i++) {
    if (fa < fb) {
      hi = b;
      b = a;
      fb = fa;
      a = hi - ratio * (hi - lo);
      fa = fn(a);
    }
    else {
      lo = a;
      a = b;
      fa = fb;
      b = lo + ratio * (hi - lo);
      fb = fn(b);
    }
  }
  return (lo + hi) / 2;
}

// Maximize a smooth core-clearance function, with a golden-section step
// when the quadratic estimate is unsuitable (notably at the horizon cap).
function maximizeCore(fn, lo, hi) {
  const ratio = (3 - Math.sqrt(5)) / 2, tol = 1e-8;
  let x = lo + ratio * (hi - lo), w = x, v = x;
  let fx = fn(x), fw = fx, fv = fx, d = 0, e = 0;
  for (let i = 0; i < 64; i++) {
    const mid = (lo + hi) / 2;
    if (Math.abs(x - mid) <= 2 * tol - (hi - lo) / 2) break;
    let step = 0, parabolic = false;
    if (Math.abs(e) > tol) {
      const r = (x - w) * (fx - fv);
      let q = (x - v) * (fx - fw), numerator = (x - v) * q - (x - w) * r;
      q = 2 * (q - r);
      if (q > 0) numerator = -numerator;
      q = Math.abs(q);
      const old = e;
      e = d;
      if (q > 0 && Math.abs(numerator) < Math.abs(old * q / 2)
        && numerator > q * (lo - x) && numerator < q * (hi - x)) {
        step = numerator / q;
        parabolic = true;
        if (x + step - lo < 2 * tol || hi - x - step < 2 * tol)
          step = mid >= x ? tol : -tol;
      }
    }
    if (!parabolic) {
      e = x < mid ? hi - x : lo - x;
      step = ratio * e;
    }
    d = Math.abs(step) >= tol ? step : step >= 0 ? tol : -tol;
    const u = x + d, fu = fn(u);
    if (fu >= fx) {
      if (u >= x) lo = x; else hi = x;
      v = w; fv = fw; w = x; fw = fx; x = u; fx = fu;
    } else {
      if (u < x) lo = u; else hi = u;
      if (fu >= fw || w === x) {
        v = w; fv = fw; w = u; fw = fu;
      } else if (fu >= fv || v === x || v === w) {
        v = u; fv = fu;
      }
    }
  }
  return fx;
}

function geodeticNormal(v) {
  return unit([v[0], v[1], v[2] / (B * B)]);
}
function rotateZ(v, c, s) {
  return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
}
function sphericalLog(n, q) {
  const d = dot(n, q), tangent = sub(q, scale(n, d)), r = norm(tangent);
  return r === 0 ? tangent : scale(tangent, Math.atan2(r, d) / r);
}

// Width of the swept core path, not the instantaneous footprint. Use the
// same spherical geodetic distance/bearing convention as Taiyin's route
// table, but evaluate the visible circular-limb envelope directly.
function sweptPathWidth(event, v) {
  const t = event.maximum, n = geodeticNormal(v), gst = sidereal(t);
  const { partialBegin, partialEnd, centralBegin, centralEnd } = event.contacts;
  if (partialBegin === null || partialEnd === null) return 0;
  const centerNormal = time => {
    const e = event.at(time), p = axisIntersection(e).point;
    if (!p) return null;
    const d = gst - sidereal(time);
    return geodeticNormal(rotateZ(shadowVector(e, p), Math.cos(d), Math.sin(d)));
  };
  const h = 10 / 86400;
  // Near a grazing central path, the axis may only intersect the Earth
  // briefly. Keep the direction samples inside the actual central interval.
  const before = centerNormal(t - Math.min(h, (t - (centralBegin ?? t - 2 * h)) / 2));
  const after = centerNormal(t + Math.min(h, ((centralEnd ?? t + 2 * h) - t) / 2));
  if (!before && !after) return 0;
  const track = sub(after ? sphericalLog(n, after) : [0, 0, 0],
    before ? sphericalLog(n, before) : [0, 0, 0]);
  if (norm(track) < 1e-12) return 0;
  const across = unit(cross(n, track));

  // Share Earth-fixed Sun/Moon states across the two spatial root solves.
  // The states use the existing eclipse polynomial and actual sidereal
  // time, so no further approximation of the ephemeris is introduced.
  const cache = new Map();
  const at = time => {
    if (!cache.has(time)) {
      const d = gst - sidereal(time), c = Math.cos(d), s = Math.sin(d);
      cache.set(time, event.provider.evaluate(time).map(p => rotateZ(p, c, s)));
    }
    return cache.get(time);
  };
  const nodes = [...new Set([
    ...Array.from({ length: 17 }, (_, i) => partialBegin + (partialEnd - partialBegin) * i / 16),
    t,
  ])].sort((a, b) => a - b);
  const clearance = angle => {
    const q = add(scale(n, Math.cos(angle)), scale(across, Math.sin(angle)));
    const r = RE / Math.sqrt(1 - (1 - B * B) * q[2] * q[2]);
    const point = [r * q[0], r * q[1], r * B * B * q[2]];
    const score = time => {
      const pair = at(time), moon = sub(pair[0], point), sun = sub(pair[1], point);
      const md = norm(moon), sd = norm(sun);
      const radius = Math.asin(RM / md) - Math.asin(RS / sd);
      const separation = Math.atan2(norm(cross(moon, sun)), dot(moon, sun));
      // Both constraints must be positive: internal disk contact and the
      // geometric solar horizon. Squaring removes the separation cusp.
      const core = (radius - separation) * (radius + separation);
      return Math.min(core, dot(sun, q) / sd * .001);
    };
    const values = nodes.map(score);
    let best = Math.max(...values);
    for (let i = 1; i + 1 < nodes.length; i++)
      if (values[i] >= values[i - 1] && values[i] >= values[i + 1])
        best = Math.max(best, maximizeCore(score, nodes[i - 1], nodes[i + 1]));
    return best;
  };
  const center = clearance(0);
  if (!(center > 0)) return 0;
  let width = 0;
  for (const sign of [-1, 1]) {
    let lo = 0, fl = center, hi = .001, fh = clearance(sign * hi);
    while (fh > 0 && hi < Math.PI / 2) {
      lo = hi; fl = fh; hi = Math.min(Math.PI / 2, hi * 2);
      fh = clearance(sign * hi);
    }
    if (fh > 0) return 0;
    // Illinois regula falsi keeps a sign-changing bracket and converges
    // quickly on the smooth boundary. The time search is independent.
    let side = 0;
    for (let i = 0; i < 45 && hi - lo > 1e-7; i++) {
      let mid = (lo * fh - hi * fl) / (fh - fl);
      if (!(mid > lo && mid < hi) || i % 8 === 7) mid = (lo + hi) / 2;
      const f = clearance(sign * mid);
      if (f > 0) {
        lo = mid; fl = f;
        if (side === 1) fh *= .5;
        side = 1;
      } else if (f < 0) {
        hi = mid; fh = f;
        if (side === -1) fl *= .5;
        side = -1;
      } else {
        lo = hi = mid;
        break;
      }
    }
    width += (lo + hi) / 2 * RE;
  }
  return width;
}
/** Unclipped local circular-limb circumstances; no horizon or refraction. */
export function localCircumstances(event, observer) {
  const at = t => disks(event.provider.evaluate(t), observerVector(t, observer));
  const maximum = minimize(t => { const g = at(t); return -g.magnitude; }, event.maximum - .2, event.maximum + .2);
  const g = at(maximum), contacts = { partialBegin: null, maximum: null, partialEnd: null, centralBegin: null, centralEnd: null };
  if (g.magnitude <= 0)
    return { kind: 'none', magnitude: 0, contacts, at };
  const partial = t => { const g = at(t); return g.mr + g.sr - g.separation; };
  contacts.maximum = maximum;
  contacts.partialBegin = directContact(partial, maximum, -1);
  contacts.partialEnd = directContact(partial, maximum, 1);
  let kind = 'partial';
  if (g.separation < Math.abs(g.mr - g.sr)) {
    kind = g.mr > g.sr ? 'total' : 'annular';
    const central = t => { const g = at(t); return Math.abs(g.mr - g.sr) - g.separation; };
    contacts.centralBegin = directContact(central, maximum, -1);
    contacts.centralEnd = directContact(central, maximum, 1);
  }
  return { kind, magnitude: g.magnitude, contacts, at };
}
export function solarGroundPoint(event, t, central = false) {
  if (t === null)
    return null;
  const e = event.at(t);
  let point;
  if (central) {
    const hit = axisIntersection(e);
    // Central contacts are tangencies, independent of which side of
    // zero the last discriminant sample landed on.
    point = [-e.x, e.y, 2 - 2 * hit.vertex];
  }
  else
    point = coneDiscriminantFast(e, e.l1, true).point;
  return { time: JulianTime.fromTT(2451545 + t), ...location(surface(shadowVector(e, point)), t) };
}
export function solarMaximumDetails(event) {
  const t = event.maximum, e = event.at(t), hit = axisIntersection(e);
  let v;
  if (hit.point)
    v = shadowVector(e, hit.point);
  else {
    // Start at the cone's closest point and maximize the topocentric magnitude
    // on the ellipsoid. This also handles partial and noncentral eclipses.
    v = surface(shadowVector(e, coneDiscriminantFast(e, e.l1, true).point));
    let step = .1;
    const pair = event.provider.evaluate(t);
    for (let i = 0; i < 60 && step > 1e-8; i++) {
      const normal = unit(v), east = unit(cross([0, 0, 1], normal)), north = unit(cross(normal, east));
      let best = v, score = disks(pair, v).magnitude;
      for (const direction of [east, north])
        for (const sign of [-1, 1]) {
          const candidate = surface(add(v, scale(direction, RE * step * sign))), value = disks(pair, candidate).magnitude;
          if (value > score) {
            best = candidate;
            score = value;
          }
        }
      if (best === v)
        step *= .5;
      v = best;
    }
  }
  const maximumLocation = location(v, t), g = disks(event.provider.evaluate(t), v);
  let pathWidthKm = 0, centralDurationSeconds = 0;
  if (hit.point) {
    const local = localCircumstances(event, maximumLocation);
    if (local.contacts.centralBegin !== null)
      centralDurationSeconds = (local.contacts.centralEnd - local.contacts.centralBegin) * 86400;
    pathWidthKm = sweptPathWidth(event, v);
  }
  return { maximumLocation, magnitude: hit.point ? g.mr / g.sr : Math.max(0, g.magnitude), pathWidthKm, centralDurationSeconds };
}
