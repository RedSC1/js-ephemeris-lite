export type ChartReference =
  | 'ascendant' | 'midheaven'
  | 'sun' | 'moon' | 'mercury' | 'venus' | 'mars'
  | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'pluto'
  | string;

export interface ArabicPartDefinition {
  id: string;
  name?: string;
  /** Stable presentation token; renderers may map it to SVG or a private-use font glyph. */
  glyphId?: string;
  /** Formula family, kept explicit because similarly named lots vary between authors. */
  tradition?: string;
  dayFormula: readonly [ChartReference, ChartReference, ChartReference];
  nightFormula?: readonly [ChartReference, ChartReference, ChartReference];
}

export function arabicPart(definition: ArabicPartDefinition): Readonly<ArabicPartDefinition> {
  if (!definition.id) throw new TypeError('Arabic part id must not be empty');
  if (definition.dayFormula.length !== 3 ||
      (definition.nightFormula !== undefined && definition.nightFormula.length !== 3)) {
    throw new TypeError('Arabic part formulas must be [anchor, plus, minus]');
  }
  return Object.freeze({
    ...definition,
    dayFormula: Object.freeze([...definition.dayFormula]) as ArabicPartDefinition['dayFormula'],
    nightFormula: definition.nightFormula
      ? Object.freeze([...definition.nightFormula]) as ArabicPartDefinition['nightFormula'] : undefined,
  });
}

export const PART_OF_FORTUNE = arabicPart({
  id: 'part-of-fortune',
  name: 'Part of Fortune',
  glyphId: 'part-of-fortune',
  tradition: 'paulus-seven-hermetic-lots',
  dayFormula: ['ascendant', 'moon', 'sun'],
  nightFormula: ['ascendant', 'sun', 'moon'],
});

export const LOT_OF_SPIRIT = arabicPart({
  id: 'lot-spirit', name: 'Lot of Spirit', glyphId: 'lot-spirit',
  tradition: 'paulus-seven-hermetic-lots',
  dayFormula: ['ascendant', 'sun', 'moon'],
  nightFormula: ['ascendant', 'moon', 'sun'],
});

export const LOT_OF_EROS = arabicPart({
  id: 'lot-eros', name: 'Lot of Eros', glyphId: 'lot-eros',
  tradition: 'paulus-seven-hermetic-lots',
  dayFormula: ['ascendant', 'venus', 'lot-spirit'],
  nightFormula: ['ascendant', 'lot-spirit', 'venus'],
});

export const LOT_OF_NECESSITY = arabicPart({
  id: 'lot-necessity', name: 'Lot of Necessity', glyphId: 'lot-necessity',
  tradition: 'paulus-seven-hermetic-lots',
  dayFormula: ['ascendant', 'part-of-fortune', 'mercury'],
  nightFormula: ['ascendant', 'mercury', 'part-of-fortune'],
});

export const LOT_OF_COURAGE = arabicPart({
  id: 'lot-courage', name: 'Lot of Courage', glyphId: 'lot-courage',
  tradition: 'paulus-seven-hermetic-lots',
  dayFormula: ['ascendant', 'part-of-fortune', 'mars'],
  nightFormula: ['ascendant', 'mars', 'part-of-fortune'],
});

export const LOT_OF_VICTORY = arabicPart({
  id: 'lot-victory', name: 'Lot of Victory', glyphId: 'lot-victory',
  tradition: 'paulus-seven-hermetic-lots',
  dayFormula: ['ascendant', 'jupiter', 'lot-spirit'],
  nightFormula: ['ascendant', 'lot-spirit', 'jupiter'],
});

export const LOT_OF_NEMESIS = arabicPart({
  id: 'lot-nemesis', name: 'Lot of Nemesis', glyphId: 'lot-nemesis',
  tradition: 'paulus-seven-hermetic-lots',
  dayFormula: ['ascendant', 'part-of-fortune', 'saturn'],
  nightFormula: ['ascendant', 'saturn', 'part-of-fortune'],
});

/**
 * Paulus' seven-planet set in dependency order. Pass the whole array to
 * `calculateWesternChart`; later lots intentionally refer to Fortune/Spirit.
 */
export const HERMETIC_LOTS = Object.freeze([
  PART_OF_FORTUNE, LOT_OF_SPIRIT, LOT_OF_EROS, LOT_OF_NECESSITY,
  LOT_OF_COURAGE, LOT_OF_VICTORY, LOT_OF_NEMESIS,
] as const);

/**
 * Glyph tokens already drawn by the project. Definitions without a formula
 * are catalogued for UI identity only; their historical formulas are not
 * silently guessed because they differ by author, sect and sometimes sex.
 */
export const ARABIC_PART_GLYPHS = Object.freeze({
  'part-of-fortune': 'part-of-fortune',
  'lot-spirit': 'lot-spirit',
  'lot-eros': 'lot-eros',
  'lot-necessity': 'lot-necessity',
  'lot-courage': 'lot-courage',
  'lot-victory': 'lot-victory',
  'lot-nemesis': 'lot-nemesis',
  'lot-basis': 'lot-basis',
  'lot-exaltation': 'lot-exaltation',
  'lot-marriage': 'lot-marriage',
  'lot-father': 'lot-father',
  'lot-mother': 'lot-mother',
  'lot-children': 'lot-children',
  'lot-occupation': 'lot-occupation',
  'lot-property': 'lot-property',
  'lot-death': 'lot-death',
} as const);
