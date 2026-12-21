// Internal table codec. Decode once at module initialization, never in the evaluator.
// Unsigned fields are little-endian, six bits per character. The accumulator must
// not be coerced to int32: coefficient fields may occupy more than 32 bits.
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bitReader(text) {
  let cursor = 0, available = 0, word = 0;
  function read(bits) {
    let result = 0, multiplier = 1;
    while (bits > 0) {
      if (!available) {
        word = ALPHABET.indexOf(text[cursor++]);
        if (word < 0) throw new RangeError('Invalid series data');
        available = 6;
      }
      const take = Math.min(available, bits);
      result += multiplier * (word & ((1 << take) - 1));
      multiplier *= 1 << take;
      word >>= take;
      available -= take;
      bits -= take;
    }
    return result;
  }

  return read;
}

// A six-bit width (zero for 0), then the low bits of the signed
// zigzag code. The high bit is implicit; padding is under six bits.
export function decodeIntegers(text, count) {
  const read = bitReader(text);
  const values = [];
  for (let i = 0; i < count; i++) {
    const bits = read(6);
    const z = bits ? 2 ** (bits - 1) + read(bits - 1) : 0;
    values.push(z % 2 ? -(z + 1) / 2 : z / 2);
  }
  return values;
}

export function decodeSeries(frequencies, exceptions, steps, streams, legendre = false) {
  const [read, delta, width, frequencyInfo] = streams.map(bitReader);
  let extra = 0;
  // A zero exponent leaves the literal frequency intact. The leading
  // one is implicit for all nonzero unsigned significands.
  const magnitude = bits => 2 ** (bits - 1) + read(bits - 1);
  for (let i = 0; i < frequencies.length; i++) {
    const exponent = frequencyInfo(6);
    if (!exponent) continue;
    const value = magnitude(frequencyInfo(6));
    frequencies[i] = (frequencyInfo(1) ? -value : value) / 2 ** exponent;
  }

  const indexBits = Math.ceil(Math.log2(frequencies.length));
  const modulus = 2 ** indexBits;
  let index = 0;
  return steps.map(step => Array.from({ length: read(5) }, (_, degree) => {
    const terms = [];
    for (let left = read(11); left > 0; left--) {
      index = (index + delta(indexBits)) % modulus;
      const frequency = frequencies[index];
      const bits = width(6);
      if (!bits) {
        terms.push(exceptions[extra++], exceptions[extra++], frequency);
        continue;
      }
      const m = magnitude(bits);
      const signed = read(bits + 3);
      const phase = (signed % 2 ? -(signed + 1) : signed) / (2 * m);
      const amplitude = legendre ? m * step
        : m * step / 8 ** degree / Math.max(1, Math.abs(frequency) / 500);
      terms.push(amplitude, phase, frequency);
    }
    return terms;
  }));
}

// Entries are either eight polynomial coefficients or [lhs, ±(rhs + 1)].
// Operands always precede the row being reconstructed.
export function decodeArguments(rows, order) {
  const values = [];
  for (const row of rows) {
    const [a, b] = row;
    values.push(row.length === 8 ? row :
      values[a].map((x, k) => x + Math.sign(b) * values[Math.abs(b) - 1][k]));
  }
  return order.map(i => values[i]);
}

// Each printable ASCII code holds three days' corrections, low trit first.
export function historicalCorrection(text, index) {
  const code = text.charCodeAt(Math.floor(index / 3)) - 40;
  return Math.floor(code / 3 ** (index % 3)) % 3 - 1;
}
