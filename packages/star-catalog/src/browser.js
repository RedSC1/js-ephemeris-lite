import { parseTsc1Catalog } from 'js-ephemeris-lite/fixed-stars';
import { LITE_STAR_CATALOG_INFO, LITE_STAR_CATALOG_URL, PACKED_STAR_CATALOG_URL } from './catalog.js';
import { unpackLiteStarCatalogBytes } from './packed.js';
export { LITE_STAR_CATALOG_INFO, LITE_STAR_CATALOG_URL, PACKED_STAR_CATALOG_URL, unpackLiteStarCatalogBytes };

export async function loadLiteStarCatalogBytes() {
  const packed = typeof DecompressionStream === 'function';
  const response = await fetch(packed ? PACKED_STAR_CATALOG_URL : LITE_STAR_CATALOG_URL);
  if (!response.ok) throw new Error(`unable to load lite TSC1 catalog: HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!packed) return bytes;
  // Some servers already decoded Content-Encoding: gzip.
  if (bytes[0] !== 31 || bytes[1] !== 139) return unpackLiteStarCatalogBytes(bytes);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return unpackLiteStarCatalogBytes(new Uint8Array(await new Response(stream).arrayBuffer()));
}

export async function loadLiteStarCatalog() {
  return parseTsc1Catalog(await loadLiteStarCatalogBytes());
}
