/**
 * The 10 training calculators, ported from lib/state/tools_state.dart.
 *
 * Weight/distance calculators (1RM, plates, warm-up, RPE load) operate in the
 * user's DISPLAY units — the UI converts on input, exactly as the Flutter app
 * does. BMI, calories, body-fat, FFMI, DOTS and Wilks operate in kg/cm, since
 * the Flutter state seeds them from the kg/cm profile.
 */
import { rpePercent } from '../models/workout';
import { dartRound, round1, roundTo } from './num';

// ---- 1RM (Epley) --------------------------------------------------------
export function estimate1RM(weight: number, reps: number): number {
  return round1(weight * (1 + reps / 30));
}

// ---- BMI ----------------------------------------------------------------
export function bmi(weightKg: number, heightCm: number): number {
  return round1(weightKg / Math.pow(heightCm / 100, 2));
}

export function bmiCategory(v: number): 'Underweight' | 'Normal' | 'Overweight' | 'Obese' {
  if (v < 18.5) return 'Underweight';
  if (v < 25) return 'Normal';
  if (v < 30) return 'Overweight';
  return 'Obese';
}

// ---- Calories / TDEE / macros (Mifflin–St Jeor) -------------------------
export function bmr(sex: string, weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export function tdee(bmrValue: number, activity: number): number {
  return dartRound(bmrValue * activity);
}

export function macros(tdeeValue: number): { protein: number; carbs: number; fat: number } {
  return {
    protein: dartRound((tdeeValue * 0.3) / 4),
    carbs: dartRound((tdeeValue * 0.4) / 4),
    fat: dartRound((tdeeValue * 0.3) / 9),
  };
}

export function activityLabel(activity: number): 'Sedentary' | 'Light' | 'Active' | 'Moderate' {
  if (activity === 1.2) return 'Sedentary';
  if (activity === 1.375) return 'Light';
  if (activity === 1.725) return 'Active';
  return 'Moderate';
}

// ---- Body fat (US Navy) --------------------------------------------------
function log10(x: number): number {
  return Math.log(x) / Math.LN10;
}

export function bodyFatNavy(
  sex: string,
  heightCm: number,
  neck: number,
  waist: number,
  hip: number,
): number {
  let v: number;
  if (sex === 'male') {
    const girth = Math.max(1, waist - neck);
    v = 495 / (1.0324 - 0.19077 * log10(girth) + 0.15456 * log10(heightCm)) - 450;
  } else {
    const girth = Math.max(1, waist + hip - neck);
    v = 495 / (1.29579 - 0.35004 * log10(girth) + 0.221 * log10(heightCm)) - 450;
  }
  return round1(Math.max(3, Math.min(50, v)));
}

// ---- FFMI ---------------------------------------------------------------
export function ffmiLean(weightKg: number, bodyFatPct: number): number {
  return weightKg * (1 - bodyFatPct / 100);
}

export function ffmiScore(weightKg: number, heightCm: number, bodyFatPct: number): number {
  const m = heightCm / 100;
  return round1(ffmiLean(weightKg, bodyFatPct) / (m * m) + 6.1 * (1.8 - m));
}

export function ffmiLevel(score: number, sex: string): number {
  const s = score + (sex === 'male' ? 0 : 3);
  if (s < 18) return 0;
  if (s < 20) return 1;
  if (s < 22) return 2;
  if (s < 25) return 3;
  return 4;
}

// ---- Plates per side -----------------------------------------------------
export interface PlateCount {
  weight: number;
  count: number;
}

export function defaultPlateSteps(isLb: boolean): number[] {
  return isLb ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25];
}

/** Dart: platesPerSide(displayTarget, displayBar) with no place-stock. */
export function platesPerSide(
  displayTarget: number,
  displayBar: number,
  steps: number[],
): PlateCount[] {
  let perSide = Math.max(0, (displayTarget - displayBar) / 2);
  const out: PlateCount[] = [];
  for (const p of steps) {
    const count = Math.floor(perSide / p + 1e-6);
    if (count > 0) {
      out.push({ weight: p, count });
      perSide = round1(perSide - count * p);
    }
  }
  return out;
}

export function loadableTotal(displayTarget: number, displayBar: number, steps: number[]): number {
  const parts = platesPerSide(displayTarget, displayBar, steps);
  return round1(displayBar + parts.reduce((a, p) => a + p.weight * p.count, 0) * 2);
}

// ---- Warm-up ramp --------------------------------------------------------
export interface WarmupSet {
  pct: string;
  reps: number;
  weight: number;
}

export function warmupSets(displayTarget: number, step: number): WarmupSet[] {
  const spec: Array<[number, number]> = [
    [40, 10],
    [60, 5],
    [80, 3],
    [90, 1],
  ];
  return spec.map(([pct, reps]) => ({
    pct: `${pct}%`,
    reps,
    weight: roundTo((displayTarget * pct) / 100, step),
  }));
}

// ---- RPE load ------------------------------------------------------------
export function effortShare(reps: number, rpe: number): number {
  return rpePercent(reps, rpe) ?? 1 / (1 + reps / 30);
}

export function rpeOneRm(weightShown: number, reps: number, rpe: number): number {
  return round1(weightShown / effortShare(reps, rpe));
}

/** Target working weight in display units for a desired reps/RPE. */
export function rpeTargetLoad(
  oneRmShown: number,
  targetReps: number,
  targetRpe: number,
  step: number,
): number {
  return roundTo(oneRmShown * effortShare(targetReps, targetRpe), step);
}

// ---- DOTS / Wilks --------------------------------------------------------
export function strengthLevel(s: number): number {
  if (s < 250) return 0;
  if (s < 325) return 1;
  if (s < 400) return 2;
  if (s < 475) return 3;
  return 4;
}

export function dotsScore(sex: string, total: number, bodyKg: number): number {
  const male = sex === 'male';
  const bw = Math.min(Math.max(bodyKg, 40), male ? 210 : 150);
  const c = male
    ? [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093]
    : [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706];
  const den =
    (c[0] as number) +
    (c[1] as number) * bw +
    (c[2] as number) * bw * bw +
    (c[3] as number) * Math.pow(bw, 3) +
    (c[4] as number) * Math.pow(bw, 4);
  return round1((total * 500) / den);
}

export function wilksScore(sex: string, total: number, bodyKg: number): number {
  const male = sex === 'male';
  const bw = Math.min(Math.max(bodyKg, male ? 40 : 26.51), male ? 201.9 : 154.53);
  const c = male
    ? [-216.0475144, 16.2606339, -0.002388645, -0.00113732, 7.01863e-6, -1.291e-8]
    : [594.31747775582, -27.23842536447, 0.82112226871, -0.00930733913, 4.731582e-5, -9.054e-8];
  let den = 0;
  for (let i = 0; i < c.length; i++) den += (c[i] as number) * Math.pow(bw, i);
  return round1((total * 500) / den);
}
