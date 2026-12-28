import { type GymData } from '../persistence/gymData';
import { PrKind } from '../models/workout';
import { exerciseRecord } from './stats';
import { isRepsOnly } from './lastTime';

/**
 * Per-exercise goals, ported from the goal helpers in stats_state.dart.
 * A goal is a target number plus an optional due date; what the number means
 * depends on how the exercise is recorded.
 */

/** Dart goalKind: match the exercise's own PR kind, else reps-only vs weight. */
export function goalKind(data: GymData, id: string): PrKind {
  const kind = exerciseRecord(data.collections.sessions, id)?.kind;
  if (kind === PrKind.weight || kind === PrKind.reps) return kind;
  return isRepsOnly(data, id) ? PrKind.reps : PrKind.weight;
}

/** Dart goalBest: the current best, but only when it is the same kind as the goal. */
export function goalBest(data: GymData, id: string): number {
  const r = exerciseRecord(data.collections.sessions, id);
  return r != null && r.kind === goalKind(data, id) ? r.best : 0;
}

/** How far along the goal is, 0..1. */
export function goalProgress(data: GymData, id: string): number {
  const goal = data.settings.exerciseGoals[id];
  if (goal == null || goal.target <= 0) return 0;
  return Math.min(1, Math.max(0, goalBest(data, id) / goal.target));
}

/** Whole days until the goal is due; negative once it has passed. */
export function goalDaysLeft(due: Date, now = new Date()): number {
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const b = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  return Math.round((b - a) / 86400000);
}
