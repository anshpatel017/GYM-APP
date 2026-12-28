/**
 * Localized muscle / equipment / difficulty labels. Maps each catalog value to
 * the ARB key whose English value is that same label, so English (and any locale
 * without the key) renders exactly as before, and es/it/zh/… translate.
 */
import { kMuscles } from './muscles';

/** muscle id → ARB key (e.g. 'chest' → 'muscleChest'). */
export const MUSCLE_KEY: Record<string, string> = {
  chest: 'muscleChest',
  shoulders: 'muscleShoulders',
  biceps: 'muscleBiceps',
  abdomen: 'muscleAbdomen',
  obliques: 'muscleObliques',
  quads: 'muscleQuads',
  forearm: 'muscleForearm',
  trapezius: 'muscleTrapezius',
  back: 'muscleBack',
  lowerback: 'muscleLowerBack',
  triceps: 'muscleTriceps',
  glutes: 'muscleGlutes',
  hamstrings: 'muscleHamstrings',
  calves: 'muscleCalves',
};

/** equipment name → ARB key (e.g. 'Barbell' → 'equipBarbell'). */
export const EQUIP_KEY: Record<string, string> = {
  Barbell: 'equipBarbell',
  Dumbbell: 'equipDumbbell',
  Cable: 'equipCable',
  Machine: 'equipMachine',
  Bodyweight: 'equipBodyweight',
  Weighted: 'equipWeighted',
  Band: 'equipBand',
  Kettlebell: 'equipKettlebell',
  Rings: 'equipRings',
  Other: 'equipOther',
};

/** difficulty name → ARB key. */
export const DIFF_KEY: Record<string, string> = {
  Beginner: 'diffBeginner',
  Intermediate: 'diffIntermediate',
  Advanced: 'diffAdvanced',
};

const MUSCLE_LABEL_EN: Record<string, string> = Object.fromEntries(kMuscles.map((m) => [m.id, m.label]));

type T = (key: string) => string;

/** Translated muscle label for a muscle id, or its English label. */
export function muscleLabel(id: string, t: T): string {
  const key = MUSCLE_KEY[id];
  return key != null ? t(key) : (MUSCLE_LABEL_EN[id] ?? id);
}

export function equipmentLabel(name: string, t: T): string {
  const key = EQUIP_KEY[name];
  return key != null ? t(key) : name;
}

export function difficultyLabel(name: string, t: T): string {
  const key = DIFF_KEY[name];
  return key != null ? t(key) : name;
}
