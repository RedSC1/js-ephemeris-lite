import type { Tsc1Catalog } from 'js-ephemeris-lite/fixed-stars';

/** Since 1.4.0 this points to gzip-compressed TSP1. Use loadLiteStarCatalogBytes() for TSC1. */
export const LITE_STAR_CATALOG_URL: URL;
export const PACKED_STAR_CATALOG_URL: URL;
/** Restores TSC1 from TSP1 after transport decompression. */
export function unpackLiteStarCatalogBytes(bytes: Uint8Array): Uint8Array;
/** Metadata for the restored TSC1 bytes, not the compressed file. */
export const LITE_STAR_CATALOG_INFO: Readonly<{
  format: 'TSC1';
  version: 1;
  stars: 2057;
  aliases: 12242;
  bytes: 559930;
  sha256: '91587ffc17edde9c0736c0df821a5a9a97adda8bfe82ddfdae0d79e4f3312f40';
  magnitudeSelection: string;
}>;
export function loadLiteStarCatalogBytes(): Promise<Uint8Array>;
export function loadLiteStarCatalog(): Promise<Tsc1Catalog>;
