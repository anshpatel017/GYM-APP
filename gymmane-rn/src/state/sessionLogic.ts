/**
 * Pure live-session helpers, ported (focused subset) from lib/state/workout_state.dart.
 * Builds a WorkoutSession from picked exercises (seeding sets from history), and
 * turns a finished session into a LoggedSession. Mutations (toggle/bump/add) and
 * the rest timer live in the store.
 */
import type { GymData } from '../persistence/gymData';
import { allExercises, fitsHere, modeOf } from '../catalog/library';
import type { Exercise } from '../models/exercise';
import { exerciseHistory } from '../stats/stats';
import { Units } from '../utils/units';
import { roundTo } from '../utils/num';
import {
  LoggedExercise,
  LoggedSession,
  LoggedSet,
  SessionExercise,
  SessionSet,
  SetKind,
  WorkoutSession,
} from '../models';

export const DEFAULT_SETS = 3;

/** Dart _progressBump: add the per-exercise step only when every working set hit its reps. */
function progressBump(step: number, working: LoggedSet[]): number {
  if (step <= 0 || working.length === 0) return 0;
  const target = working[0]?.reps ?? 0;
  if (working.some((l) => l.reps < target)) return 0;
  return step;
}

/** Dart _warmupSpec: four tenths for ten, six for five, eight for three. */
const WARMUP_SPEC: ReadonlyArray<readonly [number, number]> = [
  [0.4, 10],
  [0.6, 5],
  [0.8, 3],
];

/**
 * Dart _warmupFor: a ramp up to the heaviest set, rounded to the plate step.
 * With no weight on the bar it is one set at half the reps instead, and
 * nothing at all below two reps.
 */
export function warmupSetsFor(sets: readonly SessionSet[], units: Units): SessionSet[] {
  if (sets.length === 0) return [];
  const target = sets.reduce((m, st) => Math.max(m, st.weight), 0);
  if (target <= 0) {
    const reps = sets.reduce((m, st) => Math.max(m, st.reps), 0);
    return reps < 2 ? [] : [new SessionSet(Math.ceil(reps / 2), 0, false, SetKind.warmup)];
  }
  return WARMUP_SPEC.map(
    ([share, reps]) =>
      new SessionSet(
        reps,
        units.fromDisplayWeight(roundTo(units.toDisplayWeight(target * share), units.plateStep)),
        false,
        SetKind.warmup,
      ),
  );
}

/** Seed the opening sets for an exercise from its most recent working sets, else defaults. */
export function openingSets(data: GymData, id: string): SessionSet[] {
  const last = exerciseHistory(data.collections.sessions, id)[0]?.ex.workingSets ?? [];
  if (last.length > 0) {
    const bump = progressBump(data.settings.progressStep[id] ?? 0, last);
    return last.map((l) => new SessionSet(l.reps, l.weight + bump, false));
  }
  const repsOnly = data.settings.repsOnly.includes(id);
  const w = repsOnly ? 0 : 20;
  return Array.from({ length: DEFAULT_SETS }, () => new SessionSet(10, w, false));
}

/**
 * Dart swapOptions: alternatives for an exercise mid-workout — same primary
 * muscle, same cardio-or-not, not already in the session, not archived —
 * ranked by whether the gear is here, whether you favourited it, whether you
 * have done it before, and shared secondary muscles. Ties keep catalog order.
 */
export function swapOptions(data: GymData, exId: string, n = 15): Exercise[] {
  const all = allExercises(data);
  const from = all.find((e) => e.id === exId);
  if (from == null) return [];
  const live = data.collections.live;
  const inSession = new Set(live?.exercises.map((e) => e.id) ?? []);
  const archived = new Set(data.settings.archived);
  const cardio = modeOf(data, exId) === 'cardio';
  const pool = all.filter(
    (e) =>
      e.id !== exId &&
      e.primary === from.primary &&
      !inSession.has(e.id) &&
      !archived.has(e.id) &&
      (modeOf(data, e.id) === 'cardio') === cardio,
  );
  const shared = new Set(from.secondary);
  const score = (e: Exercise): number =>
    (fitsHere(data, e) ? 8 : 0) +
    (data.settings.favorites[e.id] === true ? 4 : 0) +
    (exerciseHistory(data.collections.sessions, e.id).length > 0 ? 3 : 0) +
    (e.secondary.some((m) => shared.has(m)) ? 1 : 0);
  return pool
    .map((ex, seat) => ({ ex, s: score(ex), seat }))
    .sort((a, b) => (a.s === b.s ? a.seat - b.seat : b.s - a.s))
    .slice(0, n)
    .map((r) => r.ex);
}

/** Build a live session from picked exercise ids, in order. */
export function buildSession(data: GymData, ids: string[]): WorkoutSession {
  const byId = new Map(allExercises(data).map((e) => [e.id, e]));
  const s = new WorkoutSession();
  s.exercises = [];
  for (const id of ids) {
    const ex = byId.get(id);
    if (ex == null) continue;
    s.exercises.push(new SessionExercise(ex.id, ex.name, ex.primary, openingSets(data, id)));
  }
  s.currentIndex = 0;
  return s;
}

/** Dart finishSession: fill the summary and build the LoggedSession from done sets. */
export function finishToLoggedSession(s: WorkoutSession, elapsedSec: number): LoggedSession | null {
  const done: SessionSet[] = [];
  const working: SessionSet[] = [];
  for (const e of s.exercises) {
    for (const st of e.sets) {
      if (!st.done) continue;
      done.push(st);
      if (st.counts) working.push(st);
    }
  }
  s.summaryVolume = Math.round(working.reduce((sum, st) => sum + st.reps * st.weight, 0));
  s.summarySets = working.length;
  // Dart: a manual session banks the minutes you set, a live one the clock.
  // Both arrive here as elapsedSec, since the store's own reading already
  // returns the manual length for a manual session.
  s.summaryDuration = elapsedSec;
  s.complete = true;
  s.clearRest();
  if (done.length === 0) return null;

  const logged: LoggedExercise[] = [];
  for (const e of s.exercises) {
    const doneSets: LoggedSet[] = e.sets.filter((st) => st.done).map((st) => st.logged);
    if (doneSets.length > 0) logged.push(new LoggedExercise(e.id, e.name, e.primary, doneSets));
  }
  return new LoggedSession(s.loggedAt ?? new Date(), s.summaryDuration ?? 0, logged, s.routineId, s.name);
}

/** Index of the next exercise (after exIdx, wrapping) that still has an undone set. */
export function pendingAfter(s: WorkoutSession, exIdx: number): number | null {
  const n = s.exercises.length;
  for (let k = 1; k < n; k++) {
    const i = (exIdx + k) % n;
    if (s.exercises[i]?.hasUndone) return i;
  }
  return null;
}

/** Dart clockLabel: m:ss, floored at zero. */
export function clockLabel(seconds: number): string {
  const s = seconds < 0 ? 0 : Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Dart elapsedLabel: mm:ss, zero-padded on both sides. */
export function elapsedLabel(seconds: number): string {
  const s = seconds < 0 ? 0 : Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Dart sessionSetCount: ticked vs total, counting only sets that count. */
export function sessionSetCount(s: WorkoutSession | null): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const e of s?.exercises ?? []) {
    for (const st of e.sets) {
      if (!st.counts) continue;
      total++;
      if (st.done) done++;
    }
  }
  return { done, total };
}
