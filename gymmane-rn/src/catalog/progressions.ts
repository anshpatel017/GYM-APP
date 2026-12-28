/** Progression chains, ported from lib/catalog/exercise_catalog.dart. */
import type { LoggedSet } from '../models/workout';

export const kProgressions: readonly (readonly string[])[] = [
  [
    'wall-push-up',
    'incline-push-up',
    'knee-push-up',
    'I4hDWkc',
    'x6KpKpq',
    'decline-push-up',
    'A9qxk2F',
    'pseudo-planche-push-up',
  ],
  ['vertical-row', 'incline-row', 'mExgrF9', 'wide-row', 'weighted-inverted-row'],
  [
    'assisted-squat',
    '6YUfHPL',
    '9E25EOx',
    'bulgarian-split-squat',
    'beginner-shrimp-squat',
    'intermediate-shrimp-squat',
    'shrimp-squat',
    'weighted-shrimp-squat',
  ],
  [
    'bodyweight-romanian-deadlift',
    'bodyweight-single-leg-deadlift',
    'banded-nordic-curl-negative',
    'banded-nordic-curl',
    'nordic-curl',
  ],
  ['negative-dip', '9WTm7dq', 'bZq4bwK'],
  ['uTBt1HV', 'negative-pull-up', 'lBDjFxJ', 'HMzLjXx'],
];

export const kSlowReps: ReadonlySet<string> = new Set([
  'negative-dip',
  'negative-pull-up',
  'banded-nordic-curl-negative',
  'banded-nordic-curl',
  'nordic-curl',
]);

/** Dart: nextStepOf(id) — the next harder exercise in a chain, or null. */
export function nextStepOf(id: string): string | null {
  for (const chain of kProgressions) {
    const at = chain.indexOf(id);
    if (at >= 0 && at + 1 < chain.length) return chain[at + 1] as string;
  }
  return null;
}

/** Dart: _clearsLevel — at least 3 working sets of >= `reps` reps. */
export function clearsLevel(sets: LoggedSet[], reps: number): boolean {
  return sets.filter((s) => s.counts && s.reps >= reps).length >= 3;
}

/** The rep target used by the level-up offer (5 for slow lifts, else 8). */
export function levelUpReps(id: string): number {
  return kSlowReps.has(id) ? 5 : 8;
}
