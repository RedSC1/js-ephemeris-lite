import { readFile } from 'node:fs/promises';
import { gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { parseTsc1Catalog } from 'js-ephemeris-lite/fixed-stars';
import { PACKED_STAR_CATALOG_URL } from './catalog.js';
import { unpackLiteStarCatalogBytes } from './packed.js';

export { LITE_STAR_CATALOG_INFO, LITE_STAR_CATALOG_URL, PACKED_STAR_CATALOG_URL } from './catalog.js';
export { unpackLiteStarCatalogBytes };
const inflateCatalog = promisify(gunzip);

export async function loadLiteStarCatalogBytes() {
  const gzip = await readFile(PACKED_STAR_CATALOG_URL);
  return unpackLiteStarCatalogBytes(await inflateCatalog(gzip));
}

export async function loadLiteStarCatalog() {
  return parseTsc1Catalog(await loadLiteStarCatalogBytes());
}
