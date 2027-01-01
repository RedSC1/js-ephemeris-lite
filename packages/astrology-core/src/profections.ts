import { domicileRuler, type TraditionalPlanet } from './classical.js';
import { ZODIAC_SIGNS, type ZodiacSign } from './zodiac.js';

export interface AnnualProfection {
  age: number;
  house: number;
  sign: ZodiacSign;
  ruler: TraditionalPlanet;
}

export type ProfectionDirection = 'forward' | 'reverse';

export interface ProfectionOptions {
  /** Defaults to the Ascendant sign. */
  anchorSign?: ZodiacSign;
  /** `forward` advances through zodiacal order; defaults to `forward`. */
  direction?: ProfectionDirection;
}

export interface WholeSignProfection {
  step: number;
  house: number;
  sign: ZodiacSign;
  ruler: TraditionalPlanet;
}

export interface MonthlyProfection {
  age: number;
  /** One-based month within the profection year. */
  month: number;
  house: number;
  sign: ZodiacSign;
  ruler: TraditionalPlanet;
}

export interface ProfectionCycle {
  anchorSign: ZodiacSign;
  direction: ProfectionDirection;
  annual: Readonly<AnnualProfection>;
  monthly: Readonly<MonthlyProfection>;
}

function signIndex(sign: ZodiacSign, name: string): number {
  const index = ZODIAC_SIGNS.indexOf(sign);
  if (index < 0) throw new RangeError(`unknown ${name}: ${sign}`);
  return index;
}

function modulo(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

/**
 * Advances an explicit whole-sign anchor by a non-negative number of steps.
 * The returned house is always measured from the natal Ascendant sign.
 */
export function wholeSignProfection(
  ascendantSign: ZodiacSign,
  step: number,
  options: Readonly<ProfectionOptions> = {},
): Readonly<WholeSignProfection> {
  if (!Number.isInteger(step) || step < 0) throw new RangeError('step must be a non-negative integer');
  const ascendantIndex = signIndex(ascendantSign, 'zodiac sign');
  const anchorSign = options.anchorSign ?? ascendantSign;
  const anchorIndex = signIndex(anchorSign, 'profection anchor sign');
  const direction = options.direction ?? 'forward';
  if (direction !== 'forward' && direction !== 'reverse') {
    throw new RangeError(`unknown profection direction: ${direction}`);
  }
  const targetIndex = modulo(anchorIndex + (direction === 'forward' ? step : -step), ZODIAC_SIGNS.length);
  const sign = ZODIAC_SIGNS[targetIndex];
  return Object.freeze({
    step,
    house: modulo(targetIndex - ascendantIndex, ZODIAC_SIGNS.length) + 1,
    sign,
    ruler: domicileRuler(sign),
  });
}

/** Whole-sign annual profection for a completed integer age. */
export function annualProfection(ascendantSign: ZodiacSign, age: number): Readonly<AnnualProfection> {
  if (!Number.isInteger(age) || age < 0) throw new RangeError('age must be a non-negative integer');
  const result = wholeSignProfection(ascendantSign, age);
  return Object.freeze({ age, house: result.house, sign: result.sign, ruler: result.ruler });
}

/**
 * Whole-sign annual and monthly profections.
 * Month 1 remains in the annual sign; month 12 is eleven signs farther on.
 */
export function profectionCycle(
  ascendantSign: ZodiacSign,
  age: number,
  month: number,
  options: Readonly<ProfectionOptions> = {},
): Readonly<ProfectionCycle> {
  if (!Number.isInteger(age) || age < 0) throw new RangeError('age must be a non-negative integer');
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new RangeError('month must be an integer from 1 to 12');
  const anchorSign = options.anchorSign ?? ascendantSign;
  const direction = options.direction ?? 'forward';
  const annualStep = wholeSignProfection(ascendantSign, age, { anchorSign, direction });
  const monthlyStep = wholeSignProfection(ascendantSign, age + month - 1, { anchorSign, direction });
  return Object.freeze({
    anchorSign,
    direction,
    annual: Object.freeze({ age, house: annualStep.house, sign: annualStep.sign, ruler: annualStep.ruler }),
    monthly: Object.freeze({ age, month, house: monthlyStep.house, sign: monthlyStep.sign, ruler: monthlyStep.ruler }),
  });
}
