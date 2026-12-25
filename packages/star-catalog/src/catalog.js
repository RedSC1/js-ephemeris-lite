export const LITE_STAR_CATALOG_URL = new URL('../data/stars-bright-v5.tsc1', import.meta.url);
export const PACKED_STAR_CATALOG_URL = new URL('../data/stars-bright-v5.tsp1.gz', import.meta.url);
export const LITE_STAR_CATALOG_INFO = Object.freeze({
  format: 'TSC1',
  version: 1,
  stars: 2057,
  aliases: 12242,
  bytes: 559930,
  sha256: '91587ffc17edde9c0736c0df821a5a9a97adda8bfe82ddfdae0d79e4f3312f40',
  magnitudeSelection: 'V <= 5.0 plus Stellarium Chinese-asterism and western-zodiac line stars and two special directions',
});
