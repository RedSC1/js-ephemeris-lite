import { integerTable } from './pack-planets.mjs';
import assert from 'node:assert/strict';
import { decodeArguments } from '../src/series-codec.js';

// Find sum/difference identities in the *original* arguments. A frequency
// bucket is only an index: verify all eight coefficients, including after
// reconstruction so that rounding cannot accumulate unchecked along a chain.
function compressArguments(input) {
  const bucket = x => Math.round(x * 1e5);
  const index = new Map(), choices = input.map(() => []);
  input.forEach(([frequency], i) => {
    const key = bucket(frequency);
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(i);
  });
  input.forEach((a, i) => input.forEach((b, j) => {
    for (const sign of [1, -1]) {
      for (const k of index.get(bucket(a[0] + sign * b[0])) ?? []) {
        if (i === k || j === k) continue;
        if (a.every((x, t) => Math.abs(x + sign * b[t] - input[k][t]) < (t ? 1e-12 : 1e-8))) {
          choices[k].push([i, j, sign]);
        }
      }
    }
  }));

  const values = [], order = [], rows = [];
  const close = (row, k) => row.every((x, i) => Math.abs(x - input[k][i]) <= (i ? 1e-13 : 2e-9));
  while (rows.length < input.length) {
    const before = rows.length;
    choices.forEach((options, k) => {
      if (values[k]) return;
      for (const [i, j, sign] of options) {
        if (!values[i] || !values[j]) continue;
        const row = values[i].map((x, t) => x + sign * values[j][t]);
        if (!close(row, k)) continue;
        order[k] = rows.push([order[i], sign * (order[j] + 1)]) - 1;
        values[k] = row;
        break;
      }
    });
    if (before === rows.length) {
      const k = input.findIndex((_, i) => !values[i]);
      values[k] = input[k];
      order[k] = rows.push(input[k]) - 1;
    }
  }
  assert(decodeArguments(rows, order).every(close));
  return [rows, order];
}

export function packMoon(source) {
  let out = "import { decodeArguments, decodeIntegers } from './series-codec.js';\n";
  for (const key of ['MOON_W1', 'MOON_SCALE_DAYS', 'MOON_PRECESSION_P', 'MOON_PRECESSION_Q']) {
    out += 'export const ' + key + ' = ' + JSON.stringify(source[key]) + ';\n';
  }
  const args = compressArguments(source.MOON_ARGUMENTS);
  out += 'export const MOON_ARGUMENTS = decodeArguments(' + args.map(x => JSON.stringify(x)).join(',\n') + ');\n';
  // The lunar variable is already normalized to [-1, 1]. Keep all powers
  // and original argument indices, including the smallest nonzero pairs.
  for (const key of ['MOON_L', 'MOON_B', 'MOON_R']) {
    const scale = key === 'MOON_R' ? 1e6 : 1e12;
    const groups = source[key].map(row => {
      const result = [];
      for (let i = 0; i < row.length; i += 3) {
        const a = row[i], b = row[i + 1], k = row[i + 2];
        let x = Math.round(a * scale), y = Math.round(b * scale);
        if (!x && !y) {
          if (Math.abs(b) > Math.abs(a)) y = Math.sign(b);
          else x = Math.sign(a);
        }
        assert((x || y) && Number.isSafeInteger(x) && Number.isSafeInteger(y));
        result.push(x || 0, y || 0, k);
      }
      return result;
    });
    out += 'export const ' + key + ' = ' + '[' + groups.map(integerTable).join(',') + ']'
      + '.map(row => row.map((x, i) => i % 3 === 2 ? x : x / ' + scale + '));\n';
  }
  return out;
}
