/**
 * Stable presentation tokens for the eight Hamburg School hypothetical
 * factors. This catalogue deliberately contains no ephemeris or orbital data.
 */
export const HAMBURG_POINT_GLYPHS = Object.freeze({
  cupido: 'cupido',
  hades: 'hades',
  zeus: 'zeus',
  kronos: 'kronos',
  apollon: 'apollon',
  admetos: 'admetos',
  vulkanus: 'vulkanus',
  poseidon: 'poseidon',
} as const);

export type HamburgPointGlyphId = keyof typeof HAMBURG_POINT_GLYPHS;
