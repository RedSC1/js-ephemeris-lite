// Shared layout for the offline packer and the one-time per-body decoder.
export const STABLE_RECORD = 16 + 64 * 4 + 390 * 6 * 4;
export const CENTAUR_RECORD = 2 + 3 * 8 * 4;
const ELEMENT_WEIGHTS = [2.5, 0.5, 1, 1, 1, 0.8];

export function coefficientStep(step, index, stable) {
  // Preserve the six secular rows more tightly than periodic amplitudes.
  return stable ? step * ELEMENT_WEIGHTS[index % 6] * (index < 36 ? 0.25 : 1) : step;
}

export function decodeTable({ step, records, payload, widths }, stable) {
  const record = stable ? STABLE_RECORD : CENTAUR_RECORD;
  const header = stable ? 16 + 64 * 4 : 2;
  const view = new DataView(new ArrayBuffer(records * record));
  const bytes = atob(payload);
  let cursor = 0, field = 0, word = 0, available = 0;
  // Keep the accumulator within 32 bits, including up to seven carried bits.
  function readSmall(bits) {
    while (available < bits) {
      word |= bytes.charCodeAt(cursor++) << available;
      available += 8;
    }
    const value = word & ((1 << bits) - 1);
    word >>>= bits;
    available -= bits;
    return value;
  }
  function read(bits) {
    return bits <= 24 ? readSmall(bits) : readSmall(16) + readSmall(bits - 16) * 65536;
  }

  for (let base = 0; base < view.byteLength; base += record) {
    for (let j = 0; j < header; j++) view.setUint8(base + j, read(8));
    for (let j = header; j < record; j += 4) {
      const bits = widths.charCodeAt(field++) - 65;
      if (bits === 0) continue;
      if (bits === 31) {
        view.setUint32(base + j, read(32), true);
      } else {
        const signed = read(bits);
        const high = 1 << (bits - 1);
        const magnitude = high + (signed & (high - 1));
        const unit = coefficientStep(step, (j - header) / 4, stable);
        view.setFloat32(base + j, (signed & high ? -magnitude : magnitude) * unit, true);
      }
    }
  }
  if (field !== widths.length || cursor !== bytes.length || word !== 0) {
    throw new Error('Invalid compact asteroid table');
  }
  return view;
}
