import { tsc1AliasHash } from 'js-ephemeris-lite/fixed-stars';

// TSP1 is a transport for this fixed lite layout, not a replacement for TSC1.
export const layout = { stars: 2057, aliases: 12242, header: 132, size: 559930 };
const { stars, aliases, header, size } = layout;
const aliasBase = header + stars * 92;
const strings = aliasBase + aliases * 16;

export function checksum(bytes) {
  let a = 1, b = 0;
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return (b * 65536 + a) >>> 0;
}

export function unpackLiteStarCatalogBytes(bytes) {
  if (bytes.length !== size - aliases * 8 + 4 || String.fromCharCode(...bytes.subarray(0, 4)) !== 'TSP1') {
    throw new TypeError('Invalid TSP1 asset');
  }
  const raw = new Uint8Array(size);
  const view = new DataView(raw.buffer);
  raw.set(bytes.subarray(0, header));
  raw.set([84, 83, 67, 49]);
  let p = header;
  for (let j = 0; j < 92; j++) {
    for (let i = header + j; i < aliasBase; i += 92) raw[i] = bytes[p++];
  }
  raw.set(bytes.subarray(p + aliases * 8, -4), strings);
  function column(i) {
    let value = 0;
    for (let j = 3; j >= 0; j--) value = value * 256 + bytes[p + i + j * aliases];
    return value;
  }
  let off = 0, previousEnd = strings;
  const rows = Array.from({ length: aliases }, (_, i) => {
    const delta = column(i);
    off += delta;
    const start = strings + off;
    if (start <= previousEnd) throw new Error('Invalid TSP1 offset');
    const end = raw.indexOf(0, start);
    previousEnd = end;
    const id = column(i + 4 * aliases);
    if (end <= start || id >= stars) throw new Error('Invalid TSP1 alias');
    return { off, id, hash: tsc1AliasHash(raw.subarray(start, end)) };
  });
  // The generator checks that this catalog has no hash collisions.
  rows.sort((a, b) => a.hash < b.hash ? -1 : a.hash > b.hash ? 1 : 0);
  p = aliasBase;
  for (const { off, id, hash } of rows) {
    view.setUint32(p, off, true);
    view.setUint32(p + 4, id, true);
    view.setBigUint64(p + 8, hash, true);
    p += 16;
  }
  if (checksum(raw) !== new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getUint32(bytes.length - 4, true)) {
    throw new Error('TSP1 checksum mismatch');
  }
  return raw;
}
