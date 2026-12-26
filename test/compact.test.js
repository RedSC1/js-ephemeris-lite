import { historicalCorrection } from '../src/series-codec.js';
import { HISTORICAL_CALENDAR_DATA as packed } from '../src/generated/historical-calendar-data.js';
import { HISTORICAL_CALENDAR_DATA as raw } from '../scripts/series-input/historical-calendar-data.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from 'js-ephemeris-lite';
import * as era from 'js-ephemeris-lite/chinese-era';
import * as records from '../src/generated/chinese-era-data.js';
import * as original from '../scripts/series-input/chinese-era-data.js';
import * as moon from '../src/moon-series.js';
import * as reference from '../scripts/series-input/moon-series.js';

test('root and subpath share the same lossless historical era exports', () => {
  assert.equal(typeof era.getChineseEraNames, 'function');
  for (const key of Object.keys(era)) assert.equal(core[key], era[key], key);
  assert.deepEqual({ ...records }, { ...original });
});

test('all lunar phase indices survive reconstruction in original order', () => {
  assert.equal(moon.MOON_ARGUMENTS.length, reference.MOON_ARGUMENTS.length);
  reference.MOON_ARGUMENTS.forEach((row, k) => row.forEach((x, j) => {
    assert.ok(Math.abs(x - moon.MOON_ARGUMENTS[k][j]) <= (j ? 1e-13 : 2e-9));
  }));
  for (const key of ['MOON_L', 'MOON_B', 'MOON_R']) {
    const indices = rows => rows.map(row => row.filter((_, i) => i % 3 === 2));
    assert.deepEqual(indices(moon[key]), indices(reference[key]));
  }
});

test('planet tables preserve each frequency group and term position', async () => {
  for (const body of Object.values(core.PLANET)) {
    const before = await import('../scripts/series-input/' + body + '-series.js');
    const after = await import('../src/' + body + '-series.js');
    const mapping = new Map();
    for (const c of ['L', 'B', 'R']) {
      const key = (body === 'pluto' ? 'PLUTO_FALLBACK' : body.toUpperCase()) + '_' + c;
      assert.equal(after[key].length, before[key].length);
      before[key].forEach((row, n) => {
        const result = after[key][n];
        assert.equal(result.length, row.length);
        assert.ok(result.every(Number.isFinite));
        for (let i = 2; i < row.length; i += 3) {
          if (mapping.has(row[i])) assert.equal(mapping.get(row[i]), result[i]);
          mapping.set(row[i], result[i]);
          assert.ok(result[i - 2] > 0);
        }
      });
    }
    assert.equal(new Set(mapping.values()).size, mapping.size, body);
  }
});

test('all historical new moon and solar term corrections match the source bitmaps', () => {
  const bit = (words, i) => (words[i >>> 5] >>> (i % 32)) & 1;
  for (const key of ['newMoon', 'solarTerm']) {
    const { residualMask, residualSigns, residualRank, ...fields } = raw[key];
    const { corrections, ...actual } = packed[key];
    assert.deepEqual(actual, fields);
    assert.equal(corrections.length, Math.ceil(fields.tail[1] / 3));
    let rank = 0;
    for (let i = 0; i < fields.tail[1]; i++) {
      const expected = bit(residualMask, i) ? (bit(residualSigns, rank++) ? 1 : -1) : 0;
      assert.equal(historicalCorrection(corrections, i), expected, key + ':' + i);
    }
    assert.equal(rank, residualRank.at(-1));
  }
});

test('Pluto near-epoch integers retain their original quantization', async () => {
  const before = await import('../scripts/series-input/pluto-series.js');
  const after = await import('../src/pluto-series.js');
  for (const c of ['L', 'B', 'R']) {
    const scale = c === 'R' ? 1e13 : 1e14;
    const key = 'PLUTO_NEAR_' + c;
    assert.deepEqual(after[key], before[key].map(x => (Math.round(x * scale) || Math.sign(x)) / scale));
  }
});

test('single-planet helpers agree with the dispatcher at every accuracy tier', () => {
  for (const body of Object.values(core.PLANET)) {
    if (body === 'earth') continue; // Earth has its own dedicated API.
    const state = core[body + 'HeliocentricState'];
    const position = core[body + 'HeliocentricPosition'];
    for (const accuracy of ['fast', 'mid', 'accurate']) {
      for (const jd of [1500000, 2451545, 2700000]) {
        const expected = core.planetHeliocentricState(body, jd, accuracy);
        assert.deepEqual(state(jd, accuracy), expected);
        assert.deepEqual(position(jd, accuracy), expected.position);
      }
    }
    assert.throws(() => state(NaN), TypeError);
    assert.throws(() => state(2451545, 'invalid'), RangeError);
  }
});
