import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import * as browser from '../src/browser.js';
import { PACKED_STAR_CATALOG_URL, loadLiteStarCatalogBytes, unpackLiteStarCatalogBytes } from '../src/node.js';

const raw = await loadLiteStarCatalogBytes();
const gz = await readFile(PACKED_STAR_CATALOG_URL);
const packed = gunzipSync(gz);

test('TSP1 and browser delivery preserve every byte', async t => {
  const part = Buffer.concat([Buffer.of(1), packed]).subarray(1);
  assert.deepEqual(unpackLiteStarCatalogBytes(part), raw);
  const original = globalThis.fetch;
  const stream = globalThis.DecompressionStream;
  t.after(() => { globalThis.fetch = original; globalThis.DecompressionStream = stream; });
  for (const data of [gz, packed, raw]) {
    if (data === raw) globalThis.DecompressionStream = undefined;
    globalThis.fetch = async url => {
      assert.equal(url, data === raw ? browser.LITE_STAR_CATALOG_URL : PACKED_STAR_CATALOG_URL);
      return new Response(data);
    };
    assert.deepEqual(await browser.loadLiteStarCatalogBytes(), raw);
    assert.equal((await browser.loadLiteStarCatalog()).find('角宿一').canonicalId, 'spica');
  }
});

test('reject damaged, truncated or invalid TSP1', () => {
  for (const index of [0, 200, 189376 + 3 * 12242, packed.length - 1]) {
    const bad = Buffer.from(packed);
    bad[index] ^= 128;
    assert.throws(() => unpackLiteStarCatalogBytes(bad), /TSP1/);
  }
  assert.throws(() => unpackLiteStarCatalogBytes(packed.subarray(1)), /TSP1/);
});
