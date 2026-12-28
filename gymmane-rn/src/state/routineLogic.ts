/**
 * Pure routine helpers, ported from lib/state/routines_state.dart (+ startRoutine
 * in workout_state.dart). Routine CRUD/scheduling mutations live in the store;
 * these compute set counts, build a session from a routine, and order the list.
 * Simplification: when a routine exercise has an explicit plan, its SessionSets
 * are taken straight from the PlannedSet reps/weight (no warm-up weight derivation).
 */
import type { GymData } from '../persistence/gymData';
import { allExercises } from '../catalog/library';
import { catalogMode } from '../catalog/exercises';
import { kDefaultRoutineSets } from '../catalog/programTemplates';
import { openingSets } from './sessionLogic';
import {
  LoggedSession,
  Routine,
  SessionExercise,
  SessionSet,
  SetKind,
  WorkoutSession,
} from '../models';

/** Dart routineSets: planned working-set count, else the stored count, else a default. */
export function routineSets(r: Routine, exId: string): number {
  const planned = r.plan[exId];
  if (planned != null && planned.length > 0) {
    const working = planned.filter((p) => p.kind !== SetKind.warmup).length;
    return working === 0 ? planned.length : working;
  }
  return r.sets[exId] ?? (catalogMode(exId) === 'cardio' ? 1 : kDefaultRoutineSets);
}

/** Dart chainsToNext: this exercise is chained to the following one (superset). */
export function chainsToNext(r: Routine, exId: string): boolean {
  const i = r.exerciseIds.indexOf(exId);
  return i >= 0 && i < r.exerciseIds.length - 1 && r.chained.has(exId);
}

function adjustOpeners(base: SessionSet[], count: number): SessionSet[] {
  if (count === base.length) return base;
  if (count < base.length) return base.slice(0, Math.max(count, 1));
  const fill = base[base.length - 1] ?? new SessionSet(10, 20, false);
  const out = [...base];
  for (let i = base.length; i < count; i++) out.push(fill.copy(false));
  return out;
}

/** Dart startRoutine → _beginSession: build a live session from a routine. */
export function buildRoutineSession(data: GymData, routine: Routine): WorkoutSession {
  const byId = new Map(allExercises(data).map((e) => [e.id, e]));
  const s = new WorkoutSession();
  s.routineId = routine.id;
  s.exercises = [];
  for (const exId of routine.exerciseIds) {
    const ex = byId.get(exId);
    if (ex == null) continue;
    const planned = routine.plan[exId];
    let sets: SessionSet[];
    if (planned != null && planned.length > 0) {
      sets = planned.map((p) => new SessionSet(p.reps ?? 10, p.weightKg ?? 0, false, p.kind, null, p.sec, p.km));
    } else {
      sets = adjustOpeners(openingSets(data, exId), routineSets(routine, exId));
    }
    s.exercises.push(new SessionExercise(ex.id, ex.name, ex.primary, sets, chainsToNext(routine, exId)));
  }
  s.currentIndex = 0;
  return s;
}

/** Dart lastDoneOf: the most recent session logged for a routine. */
export function lastDoneOf(sessions: LoggedSession[], routineId: string): Date | null {
  let last: Date | null = null;
  for (const s of sessions) {
    if (s.routineId === routineId && (last == null || s.date.getTime() > last.getTime())) last = s.date;
  }
  return last;
}

/** Dart routinesByLastDone: most-recently-done first, then original order. */
export function routinesByLastDone(routines: Routine[], sessions: LoggedSession[]): Routine[] {
  const last = new Map(routines.map((r) => [r.id, lastDoneOf(sessions, r.id)]));
  const order = new Map(routines.map((r, i) => [r.id, i]));
  return [...routines].sort((a, b) => {
    const la = last.get(a.id) ?? null;
    const lb = last.get(b.id) ?? null;
    if (la != null && lb != null && la.getTime() !== lb.getTime()) return lb.getTime() - la.getTime();
    if ((la == null) !== (lb == null)) return la == null ? 1 : -1;
    return (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0);
  });
}

/** Deep copy of a routine under a new id (for duplicate). */
export function cloneRoutine(source: Routine, newId: string): Routine {
  const plan: Record<string, typeof source.plan[string]> = {};
  for (const [k, v] of Object.entries(source.plan)) plan[k] = [...v];
  return new Routine(
    newId,
    source.name,
    [...source.exerciseIds],
    { ...source.sets },
    new Set(source.chained),
    plan,
    { ...source.rest },
    source.group,
    source.color,
  );
}

/**
 * Dart chainAt: the superset group `exIdx` belongs to, as indices. Walks back
 * while the previous exercise links forward, then forward while each links on.
 * A lone exercise returns just itself.
 */
export function chainAt(exercises: readonly { linkedNext: boolean }[], exIdx: number): number[] {
  if (exIdx < 0 || exIdx >= exercises.length) return [];
  let start = exIdx;
  while (start > 0 && exercises[start - 1]!.linkedNext) start--;
  const chain = [start];
  let i = start;
  while (i < exercises.length - 1 && exercises[i]!.linkedNext) chain.push(++i);
  return chain;
}

/** Dart inSuperset: the current exercise is chained to at least one other. */
export function inSuperset(exercises: readonly { linkedNext: boolean }[], exIdx: number): boolean {
  return chainAt(exercises, exIdx).length > 1;
}

/** Dart planIdsOn: the routine(s) scheduled for a weekday (1=Mon … 7=Sun). */
export function planIdsOn(data: GymData, weekday: number): string[] {
  const out: string[] = [];
  const main = data.settings.weeklyPlan[weekday];
  if (main != null && main !== '') out.push(main);
  if (data.settings.multiPlan) {
    for (const id of data.settings.planExtras[weekday] ?? []) if (!out.includes(id)) out.push(id);
  }
  return out;
}

/** Dart routinesOn: those routines, in plan order, skipping ids that no longer exist. */
export function routinesOn(data: GymData, day: Date): Routine[] {
  const weekday = day.getDay() === 0 ? 7 : day.getDay(); // JS Sun=0 → Dart Sun=7
  const byId = new Map(data.collections.routines.map((r) => [r.id, r]));
  const out: Routine[] = [];
  for (const id of planIdsOn(data, weekday)) {
    const r = byId.get(id);
    if (r != null) out.push(r);
  }
  return out;
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Dart pendingRoutinesOn: today's routines minus the ones already logged today. */
export function pendingRoutinesOn(data: GymData, day: Date): Routine[] {
  const left = [...routinesOn(data, day)];
  const key = dayKey(day);
  let free = 0;
  for (const s of data.collections.sessions) {
    if (dayKey(s.date) !== key) continue;
    if (s.routineId == null) {
      free++;
      continue;
    }
    const i = left.findIndex((r) => r.id === s.routineId);
    if (i >= 0) left.splice(i, 1);
  }
  // sessions logged without a routine still count off the plan, oldest first
  return free > 0 ? left.slice(Math.min(free, left.length)) : left;
}

/** Dart routineOn: the one to offer for a day — the first still pending, else the last. */
export function routineOn(data: GymData, day: Date): Routine | null {
  const list = routinesOn(data, day);
  if (list.length === 0) return null;
  const pending = pendingRoutinesOn(data, day);
  return pending.length === 0 ? (list[list.length - 1] ?? null) : (pending[0] ?? null);
}

/** Dart routineGroups: group names in first-seen order. */
export function routineGroups(data: GymData): string[] {
  const out: string[] = [];
  for (const r of data.collections.routines) {
    if (r.group !== '' && !out.includes(r.group)) out.push(r.group);
  }
  return out;
}

/** Dart routinesInGroup. */
export function routinesInGroup(data: GymData, group: string): Routine[] {
  return data.collections.routines.filter((r) => r.group === group);
}

/** Dart routineTitle: a blank name shows as "New routine". */
export function routineTitle(r: Routine, fallback: string): string {
  return r.name === '' ? fallback : r.name;
}

/** Dart kFolderHues: the six routine colours. */
export const kFolderHues: readonly string[] = [
  '#F3C7B1',
  '#A78BDA',
  '#A8C99E',
  '#9CC2E8',
  '#E8CF98',
  '#E6A4B9',
];

/**
 * Dart folderHue: the chosen colour, or one derived from the id so every
 * routine looks distinct before you pick.
 */
export function folderHue(r: Routine): string {
  const seed = r.color >= 0 ? r.color : [...r.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  return kFolderHues[seed % kFolderHues.length]!;
}
