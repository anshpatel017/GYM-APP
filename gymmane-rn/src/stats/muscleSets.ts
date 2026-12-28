/**
 * Sets per muscle over a window, ported from muscleSetsBetween in
 * lib/state/stats_state.dart: a working set counts 1 for the exercise's primary
 * muscle and 0.5 for each secondary muscle.
 */
import type { LoggedSession } from '../models/workout';
import { kExerciseById } from '../catalog/exercises';
import { kMuscles } from '../catalog/muscles';
import { dayKey } from '../utils/num';

/** The radar's axes, from _axes in lib/widgets/muscle_radar.dart. */
export const kRadarAxes = [
  'chest',
  'shoulders',
  'trapezius',
  'back',
  'triceps',
  'biceps',
  'forearm',
  'abdomen',
  'quads',
  'calves',
  'hamstrings',
  'glutes',
] as const;

/** Axes that absorb a second muscle's sets, from _merged. */
export const kRadarMerged: Record<string, string> = { abdomen: 'obliques', back: 'lowerback' };

export function muscleSetsBetween(
  sessions: readonly LoggedSession[],
  from: Date,
  to: Date,
): Record<string, number> {
  const a = dayKey(from).getTime();
  const b = dayKey(to).getTime();
  const out: Record<string, number> = {};
  for (const s of sessions) {
    const d = dayKey(s.date).getTime();
    if (d < a || d > b) continue;
    for (const e of s.exercises) {
      const n = e.workingSets.length;
      if (n <= 0) continue;
      out[e.primary] = (out[e.primary] ?? 0) + n;
      for (const m of kExerciseById.get(e.id)?.secondary ?? []) {
        out[m] = (out[m] ?? 0) + n / 2;
      }
    }
  }
  return out;
}

/** The last 30 days of sets, folded onto the radar axes (Dart _month). */
export function radarSets(sessions: readonly LoggedSession[], now = new Date()): Record<string, number> {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
  const raw = muscleSetsBetween(sessions, from, now);
  const out: Record<string, number> = {};
  for (const id of kRadarAxes) {
    const merged = kRadarMerged[id];
    out[id] = (raw[id] ?? 0) + (merged != null ? (raw[merged] ?? 0) : 0);
  }
  return out;
}

/** Dart weeklySetTarget: 12 working sets per muscle per week is "fully trained". */
export const WEEKLY_SET_TARGET = 12;

/** Dart muscleTargetFor: the target scaled to a window. */
export function muscleTargetFor(days: number): number {
  return (WEEKLY_SET_TARGET * days) / 7;
}

/**
 * Dart `muscleHeatBetween`: the same sets as 0..1 against the target for a
 * window of that length, which is what the body timeline shades with.
 */
export function muscleHeatBetween(
  sessions: readonly LoggedSession[],
  from: Date,
  to: Date,
): Record<string, number> {
  const days = Math.max(
    1,
    Math.round((dayKey(to).getTime() - dayKey(from).getTime()) / 86400000) + 1,
  );
  const target = muscleTargetFor(days);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(muscleSetsBetween(sessions, from, to))) {
    out[k] = Math.min(1, Math.max(0, v / target));
  }
  return out;
}

/** Dart muscleSetsOver: sets per muscle over the last `days` days, today included. */
export function muscleSetsOver(
  sessions: readonly LoggedSession[],
  days: number,
  now = new Date(),
): Record<string, number> {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  return muscleSetsBetween(sessions, from, now);
}

/**
 * Dart neglectedMuscles: the three muscles furthest under a third of the
 * window's target, least-trained first. Nothing is flagged until you have
 * logged something.
 */
export function neglectedMuscles(
  sessions: readonly LoggedSession[],
  days: number,
  now = new Date(),
): string[] {
  const sets = muscleSetsOver(sessions, days, now);
  if (Object.keys(sets).length === 0) return [];
  const threshold = muscleTargetFor(days) / 3;
  return kMuscles
    .map((m) => m.id)
    .filter((id) => (sets[id] ?? 0) < threshold)
    .sort((a, b) => (sets[a] ?? 0) - (sets[b] ?? 0))
    .slice(0, 3);
}

/** Dart muscleHeatOver: those sets as 0..1 against the window's target. */
export function muscleHeatOver(
  sessions: readonly LoggedSession[],
  days: number,
  now = new Date(),
): Record<string, number> {
  const target = muscleTargetFor(days);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(muscleSetsOver(sessions, days, now))) {
    out[k] = Math.min(1, Math.max(0, v / target));
  }
  return out;
}

/**
 * Dart's radar caption: the muscles lagging behind. The axes are sorted by
 * set count and anything under half the busiest one is "needs more", capped
 * at three. An empty list means either nothing logged yet or a fair spread.
 */
export function radarLaggards(sets: Readonly<Record<string, number>>): string[] {
  const top = Math.max(0, ...kRadarAxes.map((id) => sets[id] ?? 0));
  if (top <= 0) return [];
  return [...kRadarAxes]
    .sort((a, b) => (sets[a] ?? 0) - (sets[b] ?? 0))
    .filter((id) => (sets[id] ?? 0) < top * 0.5)
    .slice(0, 3);
}
