import { JulianTime, julianDay, calendarDateFromJulianDay, ZonedTime } from 'js-ephemeris-lite/time';
import { solarRiseSetForDate, type SolarObserver, type SolarVisibilityOptions } from 'js-ephemeris-lite/solar-visibility';
import type { Sect, TraditionalPlanet } from './classical.js';

const order = ['sun', 'venus', 'mercury', 'moon', 'saturn', 'jupiter', 'mars'] as const;
const weekdays = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'] as const;
const nodes = ['north-node', 'south-node'] as const;
type Lord = TraditionalPlanet | typeof nodes[number];
const years: Record<Lord, number> = {
  sun: 10, venus: 8, mercury: 13, moon: 9, saturn: 11, jupiter: 12, mars: 7,
  'north-node': 3, 'south-node': 2,
};

export interface FirdariaInput {
  natalTime: JulianTime;
  targetTime: JulianTime;
  sect: Sect;
  nightNodes?: 'last' | 'after-mars';
  yearDays?: number;
}

/** Fixed length years in TT. Major and subperiods are half-open. */
export function calculateFirdaria(input: FirdariaInput) {
  const { sect, yearDays = 365.242189, nightNodes = 'last' } = input;
  const start = input.natalTime.jdTT, t = input.targetTime.jdTT;
  if (!(t >= start) || !(yearDays > 0 && Number.isFinite(yearDays)) ||
      !['day', 'night'].includes(sect) || !['last', 'after-mars'].includes(nightNodes))
    throw new RangeError('invalid Firdaria input');
  const sequence: Lord[] = sect === 'day' ? [...order, ...nodes]
    : [...order.slice(3), ...order.slice(0, 3)];
  if (sect === 'night') sequence.splice(nightNodes === 'last' ? 7 : 4, 0, ...nodes);
  const cycle = Math.floor((t - start) / (75 * yearDays));
  let age = cycle * 75;
  if (start + age * yearDays > t) age -= 75;
  if (start + (age + 75) * yearDays <= t) age += 75;
  const time = (y: number) => JulianTime.fromTT(start + y * yearDays);
  for (const lord of sequence) {
    const end = age + years[lord];
    if (t < start + end * yearDays) {
      const major = { lord, start: time(age), end: time(end) };
      const index = order.findIndex(p => p === lord);
      if (index < 0) return { major, minor: null };
      for (let i = 0; i < 7; i++) {
        const next = age + years[lord] * (i + 1) / 7;
        if (t < start + next * yearDays) return { major, minor: {
          lord: order[(index + i) % 7], start: time(age + years[lord] * i / 7), end: time(next),
        } };
      }
    }
    age = end;
  }
  throw new RangeError('unrepresentable Firdaria interval');
}

export interface PlanetaryHourInput {
  time: JulianTime;
  observer: SolarObserver;
  offsetMinutes: number;
  visibility?: SolarVisibilityOptions;
}

/** Planetary day starts at local sunrise, not midnight. */
export function calculatePlanetaryHour(input: PlanetaryHourInput) {
  const { time, offsetMinutes, observer, visibility } = input;
  const { year, month, day } = time.toZonedTime(offsetMinutes);
  const today = julianDay({ year, month, day });
  const events = (date: number) => solarRiseSetForDate(
    new ZonedTime({ ...calendarDateFromJulianDay(date), offsetMinutes }), observer, visibility);
  const todayEvents = events(today);
  if (!todayEvents.rise) throw new RangeError('no local sunrise');
  const previous = time.jdTT < todayEvents.rise.jdTT;
  const date = previous ? today - 1 : today;
  const { rise, set } = previous ? events(date) : todayEvents;
  const nextRise = (previous ? todayEvents : events(date + 1)).rise;
  if (!rise || !set || !nextRise || !(rise.jdTT <= time.jdTT && time.jdTT < nextRise.jdTT))
    throw new RangeError('no sunrise-to-sunrise interval');
  // At the western edge of a time zone the relevant sunset can fall after midnight.
  const sunset = set.jdTT > rise.jdTT ? set : events(date + 1).set;
  if (!sunset || !(rise.jdTT < sunset.jdTT && sunset.jdTT < nextRise.jdTT))
    throw new RangeError('no intervening sunset');
  const dayLord = weekdays[((Math.floor(date + 1.5) % 7) + 7) % 7];
  const daylight = time.jdTT < sunset.jdTT;
  const a = daylight ? rise : sunset, b = daylight ? sunset : nextRise;
  const boundary = (n: number) => n === 12 ? b : n === 0 ? a :
    JulianTime.fromTT(a.jdTT + (b.jdTT - a.jdTT) * n / 12);
  let i = 0;
  while (i < 11 && time.jdTT >= boundary(i + 1).jdTT) i++;
  const index = i + (daylight ? 0 : 12);
  return { dayLord, hourLord: order[(order.indexOf(dayLord) + index) % 7],
    hour: index + 1, daylight, start: boundary(i), end: boundary(i + 1),
    sunrise: rise, sunset, nextSunrise: nextRise };
}
