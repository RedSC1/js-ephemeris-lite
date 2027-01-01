import assert from 'node:assert/strict';
import test from 'node:test';
import { JulianTime } from 'js-ephemeris-lite/time';
import {
  HAMBURG_POINT_GLYPHS, HARMONIC_ASPECTS, HERMETIC_LOTS, MINOR_ASPECTS, PART_OF_FORTUNE, annualProfection, calculateSolarReturn, calculateWesternChart,
  compareWesternCharts, essentialDignityRulers, evaluateEssentialDignity,
  evaluateTraditionalPlanetCondition, findMutualReceptions, keplerianBody, profectionCycle, siderealZodiac, wholeSignProfection,
} from 'astrology-core-lite/western';
import { asteroid } from '../dist/asteroids.js';

const input = {
  time: JulianTime.fromUT1(2460311),
  location: { latitudeDeg: 39.9167, longitudeDeg: 116.3833 },
};

test('geometric placement uses the same tropical direction in both zodiacs', () => {
  const options = { ...input, targets: ['moon', 'osculating-lilith'], housePlacement: 'geometric' };
  const a = calculateWesternChart(options);
  const b = calculateWesternChart({ ...options, zodiac: siderealZodiac('true-mula') });
  assert.notEqual(a.points[0].longitudeDeg, b.points[0].longitudeDeg);
  assert.deepEqual(a.points.map(p => p.houseFraction), b.points.map(p => p.houseFraction));
  assert.throws(() => calculateWesternChart({ ...options, houseSystem: 'equal' }), RangeError);
});

test('builds a chart from explicit target names', () => {
  const chart = calculateWesternChart({
    ...input,
    targets: ['sun', 'moon', 'mercury', 'true-node', 'mean-lilith'],
    parts: [PART_OF_FORTUNE],
  });
  assert.ok(Math.abs(chart.houses.ascendantDeg - 137.955986373727) < 1e-5);
  assert.deepEqual(chart.points.map(point => point.id),
    ['sun', 'moon', 'mercury', 'true-node', 'mean-lilith']);
  assert.equal(chart.parts[0].id, 'part-of-fortune');
  assert.ok(chart.aspects.every(aspect => typeof aspect.applying === 'boolean' || aspect.applying === null));
});

test('solar return solves the natal longitude independently of relocation', () => {
  const natalTime = JulianTime.fromUT1(2451545);
  const common = {
    natalTime, targetYear: 2025, calendarOffsetMinutes: 480,
    targets: ['sun', 'moon', 'mercury'], houseSystem: 'placidus',
  };
  const beijing = calculateSolarReturn({
    ...common, location: { latitudeDeg: 39.9167, longitudeDeg: 116.3833 },
  });
  const london = calculateSolarReturn({
    ...common, location: { latitudeDeg: 51.5072, longitudeDeg: -0.1276 },
  });
  assert.ok(beijing.errorArcSeconds < 0.01);
  assert.equal(beijing.time.jdUT1, london.time.jdUT1);
  assert.notEqual(beijing.chart.houses.ascendantDeg, london.chart.houses.ascendantDeg);
  assert.equal(beijing.chart.points[0].id, 'sun');
  assert.ok(Math.abs(beijing.chart.points[0].longitudeDeg - beijing.natalLongitudeDeg) < 1e-6);
  assert.ok(Math.abs((beijing.time.jdUT1 - natalTime.jdUT1) - 25 * 365.242189) < 2);
});

test('common minor aspect catalog includes the biquintile', () => {
  assert.deepEqual(MINOR_ASPECTS.find(aspect => aspect.id === 'biquintile'), {
    id: 'biquintile', angleDeg: 144, orbDeg: 2,
  });
});

test('harmonic aspect catalog matches the twelve Parhelion fractional glyphs', () => {
  assert.deepEqual(HARMONIC_ASPECTS.map(aspect => aspect.id), [
    'decile', 'septile', 'biseptile', 'triseptile', 'novile', 'binovile',
    'quadnovile', 'undecile', 'biundecile', 'triundecile',
    'quadriundecile', 'quintundecile',
  ]);
  assert.equal(HARMONIC_ASPECTS.find(aspect => aspect.id === 'septile').angleDeg, 360 / 7);
  assert.equal(HARMONIC_ASPECTS.find(aspect => aspect.id === 'quintundecile').angleDeg, 1800 / 11);
});

test('accepts a local Keplerian target without registration', () => {
  const custom = keplerianBody({
    id: 'my-comet', epochJdTT: 2451545, semiMajorAxisAu: 3.2,
    eccentricity: 0.61, inclinationDeg: 12.4, ascendingNodeDeg: 83.1,
    argumentOfPeriapsisDeg: 151.8, meanAnomalyDeg: 24.3,
  });
  const chart = calculateWesternChart({ ...input, targets: ['sun', custom] });
  assert.equal(chart.points[1].id, 'my-comet');
  assert.equal(chart.points[1].kind, 'keplerian');
});

test('optional asteroid adapter uses qualified stable IDs', () => {
  const chart = calculateWesternChart({ ...input, targets: ['sun', asteroid('ceres'), asteroid('lilith_1181')] });
  assert.deepEqual(chart.points.map(point => point.id), ['sun', 'asteroid:ceres', 'asteroid:1181']);
});

test('rejects duplicate target IDs', () => {
  assert.throws(() => calculateWesternChart({ ...input, targets: ['sun', 'sun'] }), /duplicate/);
});

test('sidereal charts use the shared core zodiac and transform houses consistently', () => {
  const tropical = calculateWesternChart({ ...input, targets: ['sun', 'moon', 'true-node'] });
  const zodiac = siderealZodiac('lahiri');
  const sidereal = calculateWesternChart({ ...input, targets: ['sun', 'moon', 'true-node'], zodiac });
  assert.equal(sidereal.zodiac, zodiac);
  assert.ok(sidereal.points.every(point => Number.isFinite(point.longitudeDeg)));
  assert.ok(Math.abs((((tropical.points[0].longitudeDeg - sidereal.points[0].longitudeDeg) % 360) + 360) % 360 - 24) < 1);
  assert.equal(tropical.points[0].house, sidereal.points[0].house);
  assert.ok(Number.isNaN(sidereal.points[2].distanceAu));
});

test('special sidereal planes perform 3D transforms in chart output', () => {
  const zodiac = siderealZodiac('fagan-bradley', {
    referencePlane: { kind: 'solar-system-invariable', referenceJdTT: 2451545 },
  });
  const chart = calculateWesternChart({ ...input, targets: ['mars'], zodiac });
  assert.ok(Number.isFinite(chart.points[0].latitudeDeg));
  assert.ok(Number.isFinite(chart.houses.ascendantDeg));
});

test('fixed and invariable planes match the C++/Swiss three-dimensional oracles', () => {
  const base = { time: JulianTime.fromTT(2460409), location: { longitudeDeg: 0, latitudeDeg: 0 },
    targets: ['sun', 'mars'] };
  const cases = [
    [{ kind: 'ecliptic-at-epoch', referenceJdTT: 2433282.42346 },
      [[354.061803745170039, -0.003989802009938], [317.767121633721104, -1.242002229359210]]],
    [{ kind: 'solar-system-invariable', referenceJdTT: 2433282.42346 },
      [[354.068317682507029, 1.576989409159420], [317.782769605490330, 0.048697329315726]]],
  ];
  for (const [referencePlane, expected] of cases) {
    const chart = calculateWesternChart({ ...base, zodiac: siderealZodiac('fagan-bradley', {
      precession: 'iau-2006', referencePlane,
    }) });
    chart.points.forEach((point, index) => {
      assert.ok(Math.abs((((point.longitudeDeg - expected[index][0]) % 360) + 540) % 360 - 180) < 0.1 / 3600);
      assert.ok(Math.abs(point.latitudeDeg - expected[index][1]) < 0.1 / 3600);
    });
  }
});

test('rejects custom and Arabic-part point ID collisions', () => {
  const sunCollision = keplerianBody({ id: 'sun', epochJdTT: 2451545, semiMajorAxisAu: 2,
    eccentricity: 0.1, inclinationDeg: 0, ascendingNodeDeg: 0,
    argumentOfPeriapsisDeg: 0, meanAnomalyDeg: 0 });
  assert.throws(() => calculateWesternChart({ ...input, targets: [sunCollision] }), /collides/);
  assert.throws(() => calculateWesternChart({ ...input, targets: ['sun'],
    parts: [{ id: 'sun', dayFormula: ['ascendant', 'sun', 'sun'] }] }), /duplicate/);
});

test('calculates Paulus seven Hermetic lots in dependency order and preserves glyph IDs', () => {
  const chart = calculateWesternChart({
    ...input,
    targets: ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'],
    parts: HERMETIC_LOTS,
    aspects: false,
  });
  assert.deepEqual(chart.parts.map(part => part.id), [
    'part-of-fortune', 'lot-spirit', 'lot-eros', 'lot-necessity',
    'lot-courage', 'lot-victory', 'lot-nemesis',
  ]);
  assert.deepEqual(chart.parts.map(part => part.glyphId), chart.parts.map(part => part.id));
  assert.ok(chart.parts.every(part => part.tradition === 'paulus-seven-hermetic-lots'));
  assert.ok(chart.parts.every(part => part.longitudeDeg >= 0 && part.longitudeDeg < 360));
});

test('classical dignities, mutual reception, and annual profection are explicit rule sets', () => {
  const mars = evaluateEssentialDignity({ planet: 'mars', sign: 'aries', degree: 2, sect: 'day' });
  assert.equal(mars.domicile, true);
  assert.equal(mars.face, true);
  assert.equal(mars.boundRuler, 'jupiter');
  assert.deepEqual(findMutualReceptions([
    { id: 'mars', sign: 'taurus', degree: 3 },
    { id: 'venus', sign: 'aries', degree: 3 },
  ], 'day'), [{
    planet1: 'mars', planet2: 'venus',
    planet1ReceivedByPlanet2: ['domicile', 'triplicity', 'bound'],
    planet2ReceivedByPlanet1: ['domicile', 'face'],
  }]);
  assert.deepEqual(annualProfection('scorpio', 30), { age: 30, house: 7, sign: 'taurus', ruler: 'venus' });
  assert.deepEqual(wholeSignProfection('scorpio', 1, { anchorSign: 'leo', direction: 'reverse' }), {
    step: 1, house: 9, sign: 'cancer', ruler: 'moon',
  });
  assert.deepEqual(profectionCycle('scorpio', 30, 3), {
    anchorSign: 'scorpio', direction: 'forward',
    annual: { age: 30, house: 7, sign: 'taurus', ruler: 'venus' },
    monthly: { age: 30, month: 3, house: 9, sign: 'cancer', ruler: 'moon' },
  });
  assert.throws(() => profectionCycle('scorpio', 30, 13), /month/);
});

test('Egyptian bounds keep the traditional Virgo boundaries', () => {
  assert.equal(evaluateEssentialDignity({ planet: 'mercury', sign: 'virgo', degree: 6.999, sect: 'day' }).boundRuler, 'mercury');
  assert.equal(evaluateEssentialDignity({ planet: 'venus', sign: 'virgo', degree: 7, sect: 'day' }).boundRuler, 'venus');
  assert.equal(evaluateEssentialDignity({ planet: 'jupiter', sign: 'virgo', degree: 17, sect: 'day' }).boundRuler, 'jupiter');
  assert.equal(evaluateEssentialDignity({ planet: 'mars', sign: 'virgo', degree: 21, sect: 'day' }).boundRuler, 'mars');
  assert.equal(evaluateEssentialDignity({ planet: 'saturn', sign: 'virgo', degree: 28, sect: 'day' }).boundRuler, 'saturn');
});

test('dignity rulers and traditional conditions remain explicit', () => {
  assert.deepEqual(essentialDignityRulers('aries', 2), {
    sign: 'aries', degree: 2, domicile: 'mars', exaltation: 'sun',
    triplicity: { day: 'sun', night: 'jupiter', participating: 'saturn' },
    bound: 'jupiter', face: 'mars',
  });
  assert.deepEqual(evaluateTraditionalPlanetCondition({
    planet: 'mercury', longitudeDeg: 9, sunLongitudeDeg: 10,
    longitudeSpeedDegPerDay: -0.2, sect: 'day',
  }), {
    planet: 'mercury', sect: 'in-sect', retrograde: true, solarPhase: 'oriental',
    solarCondition: 'combust', solarSeparationDeg: 1,
    solarThresholds: { cazimiDeg: 17 / 60, combustDeg: 8.5, underBeamsDeg: 17 },
  });
  assert.equal(evaluateTraditionalPlanetCondition({
    planet: 'venus', longitudeDeg: 10 + 17 / 60, sunLongitudeDeg: 10,
    longitudeSpeedDegPerDay: 1, sect: 'night',
  }).solarCondition, 'cazimi');
  assert.equal(evaluateTraditionalPlanetCondition({
    planet: 'venus', longitudeDeg: 11, sunLongitudeDeg: 10,
    longitudeSpeedDegPerDay: 1, sect: 'night',
    solarThresholds: { cazimiDeg: 1, combustDeg: 4, underBeamsDeg: 12 },
  }).solarCondition, 'cazimi');
  assert.throws(() => evaluateTraditionalPlanetCondition({
    planet: 'venus', longitudeDeg: 11, sunLongitudeDeg: 10,
    longitudeSpeedDegPerDay: 1, sect: 'night',
    solarThresholds: { cazimiDeg: 2, combustDeg: 1, underBeamsDeg: 12 },
  }), /cazimi <= combust/);
});

test('chart comparison returns only cross-chart aspects and base-house placements', () => {
  const base = calculateWesternChart({ ...input, targets: ['sun', 'moon'], aspects: false });
  const overlay = calculateWesternChart({
    ...input, time: JulianTime.fromUT1(input.time.jdUT1 + 12), targets: ['sun', 'moon'], aspects: false,
  });
  const comparison = compareWesternCharts(base, overlay, [{ id: 'all', angleDeg: 0, orbDeg: 180 }]);
  assert.equal(comparison.crossAspects.length, 4);
  assert.deepEqual(comparison.overlayPlacements.map(item => item.point), ['sun', 'moon']);
  assert.ok(comparison.overlayPlacements.every(item => item.house >= 1 && item.house <= 12));
});

test('main entry point catalogues hand-drawn Hamburg glyphs without loading the optional model', () => {
  assert.deepEqual(Object.keys(HAMBURG_POINT_GLYPHS), [
    'cupido', 'hades', 'zeus', 'kronos',
    'apollon', 'admetos', 'vulkanus', 'poseidon',
  ]);
  assert.ok(Object.entries(HAMBURG_POINT_GLYPHS).every(([id, glyphId]) => id === glyphId));
});
