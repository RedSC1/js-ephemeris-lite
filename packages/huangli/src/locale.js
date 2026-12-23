import { ZH_HANT_CHARACTERS, PHRASE_SOURCES, PHRASE_EXCEPTIONS } from './zh-hant-data.js';

export const HUANGLI_LOCALE = Object.freeze({ SIMPLIFIED: 'zh-Hans', TRADITIONAL: 'zh-Hant' });
const LOCALES = new Set(Object.values(HUANGLI_LOCALE));
let dictionary;
function getDictionary() {
  if (dictionary) return dictionary;
  const exact = new Map();
  const byFirst = new Map();
  for (const source of PHRASE_SOURCES.split('|')) {
    const target = PHRASE_EXCEPTIONS[source] ??
      [...source].map(c => ZH_HANT_CHARACTERS[c] ?? c).join('');
    exact.set(source, target);
    const matches = byFirst.get(source[0]) ?? [];
    matches.push([source, target]);
    byFirst.set(source[0], matches);
  }
  dictionary = { exact, byFirst };
  return dictionary;
}

const HAN_RUN = /\p{Script=Han}+/gu;

export function validateHuangliLocale(locale) {
  if (!LOCALES.has(locale)) throw new RangeError('invalid huangli locale');
  return locale;
}

function convertRun(run) {
  const { exact: phrases, byFirst } = getDictionary();
  const exact = phrases.get(run);
  if (exact !== undefined) return exact;
  let result = '';
  for (let index = 0; index < run.length;) {
    const match = (byFirst.get(run[index]) ?? []).find(([source]) => run.startsWith(source, index));
    if (match) {
      result += match[1];
      index += match[0].length;
    } else {
      result += ZH_HANT_CHARACTERS[run[index]] ?? run[index];
      index += 1;
    }
  }
  return result;
}

/** Convert a display label without changing stable IDs or rule inputs. */
export function localizeHuangliText(text, locale = HUANGLI_LOCALE.SIMPLIFIED) {
  validateHuangliLocale(locale);
  if (typeof text !== 'string') throw new TypeError('huangli display text must be a string');
  return locale === HUANGLI_LOCALE.TRADITIONAL ? text.replace(HAN_RUN, convertRun) : text;
}

export function localizeHuangliTexts(values, locale = HUANGLI_LOCALE.SIMPLIFIED) {
  validateHuangliLocale(locale);
  return values.map(value => localizeHuangliText(value, locale));
}
