export const ZODIAC_SIGNS = Object.freeze([
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const);
export type ZodiacSign = typeof ZODIAC_SIGNS[number];

export function zodiacPosition(longitudeDeg: number) {
  if (!Number.isFinite(longitudeDeg)) throw new TypeError('longitudeDeg must be finite');
  const longitude = ((longitudeDeg % 360) + 360) % 360;
  const signIndex = Math.floor(longitude / 30);
  return Object.freeze({
    sign: ZODIAC_SIGNS[signIndex],
    signIndex,
    degree: longitude - signIndex * 30,
  });
}
