import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { parseTsc1Catalog } from 'js-ephemeris-lite/fixed-stars';
import { PACKED_STAR_CATALOG_URL, LITE_STAR_CATALOG_INFO } from '../src/catalog.js';
import { layout, checksum, unpackLiteStarCatalogBytes } from '../src/packed.js';

// Source-only generator input, not a public package asset.
const raw = await readFile(new URL('../data/stars-bright-v5.tsc1', import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'), LITE_STAR_CATALOG_INFO.sha256);
const { stars, aliases, header, size } = layout;
const cat = parseTsc1Catalog(raw);
const a = cat.aliasRecordsOffset;
assert.deepEqual([cat.starCount, cat.aliasCount, cat.starRecordsOffset, a, cat.stringTableOffset, raw.length],
  [stars, aliases, header, header + stars * 92, a + aliases * 16, size]);
const out = Buffer.alloc(size - aliases * 8 + 4);
raw.copy(out, 0, 0, header);
out.write('TSP1');
let p = header;
for (let j = 0; j < 92; j++) {
  for (let k = header; k < a; k += 92) out[p++] = raw[k + j];
}
const rows = Array.from({ length: aliases }, (_, i) => {
  const k = a + i * 16;
  if (i) assert.notEqual(raw.readBigUInt64LE(k + 8), raw.readBigUInt64LE(k - 8));
  return [raw.readUInt32LE(k), raw.readUInt32LE(k + 4)];
}).sort((x, y) => x[0] - y[0]);
for (let i = 0; i < aliases; i++) {
  const [offset, id] = rows[i];
  const delta = offset - (i ? rows[i - 1][0] : 0);
  assert(delta > 0);
  for (let j = 0; j < 4; j++) {
    out[p + i + j * aliases] = delta >>> (8 * j);
    out[p + i + (4 + j) * aliases] = id >>> (8 * j);
  }
}
raw.copy(out, p + aliases * 8, cat.stringTableOffset);
out.writeUInt32LE(checksum(raw), out.length - 4);
assert(raw.equals(unpackLiteStarCatalogBytes(out)));
await writeFile(PACKED_STAR_CATALOG_URL, gzipSync(out, { level: 9 }));
