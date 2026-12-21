import assert from 'node:assert/strict';
import { ALPHABET, decodeIntegers, decodeSeries } from '../src/series-codec.js';

// L, B in radians and R in AU. Per-body budgets include the velocity
// regressions, not just the position error relative to DE441.
export const steps = {
  mercury: [1e-13, 1], venus: [1e-14, 1], earth: [1e-13, 1], mars: [5e-14, 1],
  jupiter: [2e-13, 5], saturn: [2e-13, 10], uranus: [2e-13, 20],
  neptune: [2e-13, 30], pluto: [1e-14, 10],
};

function bitWriter() {
  let text = '', used = 0, word = 0;
  function write(value, bits) {
    assert(Number.isSafeInteger(value) && value >= 0 && value < 2 ** bits);
    while (bits) {
      const take = Math.min(6 - used, bits);
      const radix = 2 ** take;
      word += value % radix * 2 ** used;
      value = Math.floor(value / radix);
      bits -= take;
      used += take;
      if (used === 6) {
        text += ALPHABET[word];
        word = used = 0;
      }
    }
  }
  function magnitude(value, writeWidth = write) {
    const bits = value.toString(2).length;
    writeWidth(bits, 6);
    write(value - 2 ** (bits - 1), bits - 1);
    return bits;
  }
  return { write, magnitude, finish: () => text + (used ? ALPHABET[word] : '') };
}

export function integerTable(values) {
  const { write, magnitude, finish } = bitWriter();
  for (const v of values) {
    const z = v < 0 ? -2 * v - 1 : 2 * v;
    assert(Number.isSafeInteger(z));
    if (z) magnitude(z);
    else write(0, 6);
  }
  const text = finish();
  assert.deepEqual(decodeIntegers(text, values.length), values);
  return 'decodeIntegers("' + text + '",' + values.length + ')';
}

export function packPlanet(name, source) {
  const [step, radius] = steps[name];
  const scales = [step, step, step * radius];
  const pluto = name === 'pluto';
  const prefix = pluto ? 'PLUTO_FALLBACK' : name.toUpperCase();
  const keys = ['L', 'B', 'R'].map(c => prefix + '_' + c);
  const axes = keys.map(k => source[k]);
  const { write, magnitude, finish } = bitWriter();
  // Separate repetitive metadata from the high-entropy coefficient bits.
  const deltas = bitWriter(), widths = bitWriter(), frequencyInfo = bitWriter();
  const index = new Map(), precision = [], exceptions = [];

  // |T| <= 8 millennia. Protect high powers and high angular rates.
  // Pluto uses bounded Legendre polynomials on [-1,1], not powers of T.
  function units(a, k, c, n) {
    return pluto ? a / scales[c] :
      a / scales[c] * 8 ** n * Math.max(1, Math.abs(k) / 500);
  }
  axes.forEach((groups, c) => groups.forEach((terms, n) => {
    assert.equal(terms.length % 3, 0);
    for (let i = 0; i < terms.length; i += 3) {
      const a = terms[i], k = terms[i + 2];
      assert(a > 0 && Number.isFinite(k));
      if (!index.has(k)) index.set(k, index.size);
      const j = index.get(k);
      // One frequency per original envelope, at its strictest precision.
      precision[j] = Math.max(precision[j] ?? 1, Math.ceil(Math.log2(units(a, k, c, n))) + 5);
    }
  }));
  const literals = [...index.keys()].map((k, i) => {
    const d = precision[i], value = Math.round(Math.abs(k) * 2 ** d);
    if (pluto || !value || !Number.isSafeInteger(value) || d > 62) {
      frequencyInfo.write(0, 6);
      return k;
    }
    frequencyInfo.write(d, 6);
    magnitude(value, frequencyInfo.write);
    frequencyInfo.write(Number(k < 0), 1);
    return 0;
  });

  const indexBits = Math.ceil(Math.log2(index.size));
  const modulus = 2 ** indexBits;
  // Keep one predictor across all degrees and axes, including literal terms.
  let previous = 0;
  axes.forEach((groups, c) => {
    write(groups.length, 5);
    groups.forEach((terms, n) => {
      write(terms.length / 3, 11);
      for (let i = 0; i < terms.length; i += 3) {
        const a = terms[i], phase = terms[i + 1], k = terms[i + 2];
        const m = Math.max(1, Math.round(units(a, k, c, n)));
        const id = index.get(k);
        deltas.write((id - previous + modulus) % modulus, indexBits);
        previous = id;
        if (m > 1e14) {
          exceptions.push(a, phase);
          widths.write(0, 6);
        } else {
          const bits = magnitude(m, widths.write);
          const h = Math.round(phase * m);
          write(h < 0 ? -2 * h - 1 : 2 * h, bits + 3);
        }
      }
    });
  });

  const streams = [finish(), deltas.finish(), widths.finish(), frequencyInfo.finish()];
  const decoded = decodeSeries([...literals], exceptions, scales, streams, pluto);
  const recovered = new Set();
  decoded.forEach((groups, c) => groups.forEach((row, n) => {
    assert.equal(row.length, axes[c][n].length);
    assert(row.every(Number.isFinite));
    for (let j = 2; j < row.length; j += 3) recovered.add(row[j]);
  }));
  assert.equal(recovered.size, index.size, name + ': merged frequency groups');
  const args = [literals, exceptions, scales, streams, pluto].map(v => JSON.stringify(v));
  let out = "import { decodeSeries" + (pluto ? ', decodeIntegers' : '') + " } from './series-codec.js';\n";
  out += 'export const [' + keys.join(', ') + '] = decodeSeries(\n  ' + args.join(',\n  ') + '\n);\n';
  if (pluto) {
    for (const [key, row] of Object.entries(source)) {
      if (!key.startsWith('PLUTO_NEAR_')) continue;
      const scale = key.endsWith('_R') ? 1e13 : 1e14;
      const value = Array.isArray(row)
        ? integerTable(row.map(x => Math.round(x * scale) || Math.sign(x) || 0)) + '.map(x => x / ' + scale + ')'
        : JSON.stringify(row);
      out += 'export const ' + key + ' = ' + value + ';\n';
    }
  }
  return out;
}
