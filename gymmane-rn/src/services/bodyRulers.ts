/**
 * The age / height / bodyweight rulers, ported from
 * lib/widgets/body_rulers.dart (editAge, editHeight, editBodyWeight).
 *
 * Dart opens a wheel for these three, in onboarding and in settings. Each one
 * is a set of bounds, a step and a label, and which set you get depends on the
 * unit — so the configs live here, pure and tested, rather than inline in two
 * screens where they would drift apart.
 *
 * The value a ruler shows is in *display* units; `toStored` converts what came
 * back into what the profile keeps (cm and kg).
 */

/** What a ruler needs to be drawn and read back. */
export interface RulerSpec {
  value: number;
  min: number;
  max: number;
  step: number;
  majorEvery: number;
  /** Dart's `unit`, appended to the big readout. */
  unit?: string;
  /** Dart's `format` / `tickLabel` — the whole readout, unit included. */
  label?: (v: number) => string;
  /** Dart draws the height ruler vertically; the other two horizontally. */
  vertical: boolean;
  /** Display value → what the profile stores. */
  toStored: (v: number) => number;
}

const CM_PER_INCH = 2.54;

/** Dart editHeight's imperial label: `5′11″`. */
export function feetInches(totalInches: number): string {
  const n = Math.round(totalInches);
  return `${Math.trunc(n / 12)}′${n % 12}″`;
}

/** Dart editAge: 10..90 by 1, a major tick every 5. */
export function ageRuler(age: number): RulerSpec {
  return {
    value: Math.round(age),
    min: 10,
    max: 90,
    step: 1,
    majorEvery: 5,
    vertical: false,
    toStored: (v) => Math.round(v),
  };
}

/**
 * Dart editHeight, which is two rulers: inches 40..96 by 1 with a major tick
 * every foot and a feet-and-inches label, or centimetres 100..250 by 1 with a
 * major every 10. Both vertical.
 */
export function heightRuler(cm: number, isInches: boolean): RulerSpec {
  if (isInches) {
    return {
      value: Math.round(cm / CM_PER_INCH),
      min: 40,
      max: 96,
      step: 1,
      majorEvery: 12,
      label: feetInches,
      vertical: true,
      toStored: (v) => v * CM_PER_INCH,
    };
  }
  return {
    value: Math.round(cm),
    min: 100,
    max: 250,
    step: 1,
    majorEvery: 10,
    unit: 'cm',
    vertical: true,
    toStored: (v) => v,
  };
}

/**
 * Dart editBodyWeight: pounds 66..550 by 1, or kilos 30..250 by 0.5 — and the
 * opening value is rounded to the nearest half, since that is the kilo step.
 */
export function weightRuler(
  kg: number,
  isLb: boolean,
  toDisplayWeight: (kg: number) => number,
  fromDisplayWeight: (shown: number) => number,
): RulerSpec {
  return {
    value: Math.round(toDisplayWeight(kg) * 2) / 2,
    min: isLb ? 66 : 30,
    max: isLb ? 550 : 250,
    step: isLb ? 1 : 0.5,
    majorEvery: 10,
    unit: isLb ? 'lb' : 'kg',
    vertical: false,
    toStored: fromDisplayWeight,
  };
}
