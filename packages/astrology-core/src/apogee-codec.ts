/** 4 interval fields, then 4 series with 4 polynomial and 16 periodic terms. */
export function decodeSegment([bounds, ids, widths, payload]: [number[], string, string, string],
  phases: number[][], steps: number[]): Float64Array {
  const indices = atob(ids), bytes = atob(payload);
  let word = 0, used = 0, index = 0, phase = 0, cursor = 0;
  function next(step: number) {
    const bits = widths.charCodeAt(cursor++) - 65;
    if (!bits) return 0;
    while (used < bits) {
      word += bytes.charCodeAt(index++) * 2 ** used;
      used += 8;
    }
    const value = word % 2 ** bits;
    word = Math.floor(word / 2 ** bits);
    used -= bits;
    const sign = 2 ** (bits - 1);
    return (value >= sign ? -value : value + sign) * step;
  }
  const out = new Float64Array(532);
  out.set(bounds);
  for (let offset = 4; offset < out.length; offset += 132) {
    const step = steps[(offset - 4) / 132];
    for (let j = 0; j < 4; ++j) out[offset + j] = next(step);
    for (let k = offset + 4; k < offset + 132; k += 8) {
      out.set(phases[indices.charCodeAt(phase++)], k);
      for (let j = 0; j < 4; ++j) out[k + 4 + j] = next(step);
    }
  }
  return out;
}
