import { type GymData } from '../persistence/gymData';
// Dart's full reps-only rule lives in catalog/library; this module used to
// carry an incomplete copy that skipped the bodyweight inference.
import { isRepsOnly } from '../catalog/library';

export { isRepsOnly };
import { exerciseHistory } from './stats';
import { setsSummary } from '../utils/format';
import { Units } from '../utils/units';
import type { LoggedSet } from '../models/workout';

/** Dart lastSetsFor: every set of the most recent logged occurrence (warm-ups included). */
export function lastSetsFor(data: GymData, id: string): LoggedSet[] {
  const h = exerciseHistory(data.collections.sessions, id);
  return h.length === 0 ? [] : (h[0]!.ex.sets as LoggedSet[]);
}

/** Dart lastSummaryFor: "60×8 · 60×8 · 55×6", or null when there is no history. */
export function lastSummaryFor(data: GymData, id: string): string | null {
  const sets = lastSetsFor(data, id);
  if (sets.length === 0) return null;
  return setsSummary(sets, new Units(data.settings));
}

/** Dart isRepsOnly, minus the mode/loaded-hold refinement the RN port does not carry yet. */
export interface NextTarget {
  weightKg: number;
  reps: number;
  /** true when every working set hit the target reps, so the next one steps up. */
  up: boolean;
}

/**
 * Dart nextTarget: if the last session hit its rep target on every working set,
 * suggest one step heavier (or one more rep for reps-only work).
 */
export function nextTarget(data: GymData, id: string): NextTarget | null {
  const last = lastSetsFor(data, id).filter((l) => l.counts);
  if (last.length === 0) return null;
  const reps = last[0]!.reps;
  if (reps <= 0) return null;
  const hit = last.every((l) => l.reps >= reps);
  if (isRepsOnly(data, id)) return { weightKg: 0, reps: hit ? reps + 1 : reps, up: hit };
  const top = last.reduce((m, l) => Math.max(m, l.weight), 0);
  const u = new Units(data.settings);
  const step = data.settings.progressStep[id] ?? u.fromDisplayWeight(u.weightStep);
  return { weightKg: hit ? top + step : top, reps, up: hit };
}

/** Dart nextTargetLabel: "62.5 kg × 8", or "9 reps" for reps-only work. */
export function nextTargetLabel(data: GymData, id: string, repsWord: string): string | null {
  const target = nextTarget(data, id);
  if (target == null) return null;
  if (isRepsOnly(data, id)) return `${target.reps} ${repsWord.toLowerCase()}`;
  const u = new Units(data.settings);
  return `${u.weightLabel(target.weightKg)} × ${target.reps}`;
}
