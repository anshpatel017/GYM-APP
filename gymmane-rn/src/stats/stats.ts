/**
 * Statistics & aggregates, ported from lib/state/stats_state.dart.
 * Pure functions over the logged data; no global state.
 */
import { kMuscleIds } from '../catalog/muscles';
import {
  BodyweightEntry,
  LoggedExercise,
  LoggedSession,
  LoggedSet,
  PersonalRecord,
  PrKind,
  SetKind,
  prScore,
} from '../models/workout';
import { dayKey, fmt, round1, shiftDays } from '../utils/num';
import { Units } from '../utils/units';
import type { GymData } from '../persistence/gymData';

// ---- Level & heatmap -----------------------------------------------------
export const kHeatmapDays = 84;

/** Dart: athleteLevel = 1 + totalSessions ~/ 10 */
export function athleteLevel(totalSessions: number): number {
  return 1 + Math.trunc(totalSessions / 10);
}

/** Dart: heatLevel(v) */
export function heatLevel(v: number): number {
  if (v <= 0) return 0;
  if (v < 0.25) return 1;
  if (v < 0.5) return 2;
  if (v < 0.75) return 3;
  return 4;
}

function stamp(d: Date): number {
  return dayKey(d).getTime();
}

/** Dart: heatmapLevelsFor(days) */
export function heatmapLevelsFor(
  days: number,
  sessions: LoggedSession[],
  checkinDays: Date[],
  now: Date = new Date(),
): number[] {
  const load = new Map<number, number>();
  for (const d of checkinDays) load.set(stamp(d), 1);
  for (const s of sessions) {
    const k = stamp(s.date);
    load.set(k, (load.get(k) ?? 0) + Math.max(1, s.setCount));
  }
  const daily: number[] = [];
  for (let i = 0; i < days; i++) {
    const d = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + (i - (days - 1))));
    daily.push(load.get(d.getTime()) ?? 0);
  }
  const maxV = daily.reduce((m, v) => (v > m ? v : m), 0);
  if (maxV <= 0) return new Array(days).fill(0);
  return daily.map((v) => heatLevel(v / maxV));
}

// ---- Streak --------------------------------------------------------------
function dartWeekday(d: Date): number {
  const js = d.getDay(); // Sun=0..Sat=6
  return js === 0 ? 7 : js; // Dart Mon=1..Sun=7
}

/**
 * Dart: currentStreak. `weeklyPlanWeekdays` holds Dart weekdays (1..7) that
 * have a planned routine; when the plan is non-empty, unplanned days are rest
 * days and do not break the streak.
 */
export function currentStreak(
  sessions: LoggedSession[],
  checkinDays: Date[],
  weeklyPlanWeekdays: ReadonlySet<number>,
  now: Date = new Date(),
): number {
  const days = new Set<number>();
  for (const s of sessions) days.add(stamp(s.date));
  for (const d of checkinDays) days.add(stamp(d));
  if (days.size === 0) return 0;
  const first = Math.min(...days);
  const rest = (d: Date): boolean =>
    weeklyPlanWeekdays.size > 0 && !weeklyPlanWeekdays.has(dartWeekday(d));
  let cursor = dayKey(now);
  if (!days.has(cursor.getTime())) {
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }
  let n = 0;
  while (cursor.getTime() >= first) {
    if (days.has(cursor.getTime())) {
      n++;
    } else if (!rest(cursor)) {
      break;
    }
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }
  return n;
}

// ---- Totals --------------------------------------------------------------
export function totalVolumeKg(sessions: LoggedSession[]): number {
  return sessions.reduce((a, s) => a + s.volume, 0);
}

export function totalSets(sessions: LoggedSession[]): number {
  return sessions.reduce((a, s) => a + s.setCount, 0);
}

export function totalHours(sessions: LoggedSession[]): number {
  return Math.trunc(sessions.reduce((a, s) => a + s.durationSec, 0) / 3600);
}

/** Dart totalTime.inMinutes, for the all-time tile below an hour. */
export function totalMinutes(sessions: LoggedSession[]): number {
  return Math.trunc(sessions.reduce((a, s) => a + s.durationSec, 0) / 60);
}

function volumeBetween(sessions: LoggedSession[], start: Date, end: Date): number {
  return sessions
    .filter((s) => s.date.getTime() > start.getTime() && s.date.getTime() <= end.getTime())
    .reduce((a, s) => a + s.volume, 0);
}

/**
 * Dart volumeChangePct: the last 30 days against the 30 before them, as a
 * whole percentage. Null while there is nothing to compare against, which is
 * what hides the badge on the volume tile.
 */
export function volumeChangePct(sessions: LoggedSession[], now: Date = new Date()): number | null {
  const d30 = new Date(now.getTime() - 30 * 86400000);
  const d60 = new Date(now.getTime() - 60 * 86400000);
  const cur = volumeBetween(sessions, d30, now);
  const prev = volumeBetween(sessions, d60, d30);
  if (prev <= 0) return null;
  return Math.round(((cur - prev) / prev) * 100);
}

// ---- Volume series & this-week -------------------------------------------
/** Dart _dailyVolumes: total volume per day for the last `days` (oldest→newest). */
export function dailyVolumes(sessions: LoggedSession[], days: number, now: Date = new Date()): number[] {
  const byDay = new Map<number, number>();
  for (const s of sessions) {
    const k = dayKey(s.date).getTime();
    byDay.set(k, (byDay.get(k) ?? 0) + s.volume);
  }
  const out: number[] = [];
  for (let i = 0; i < days; i++) {
    const d = dayKey(shiftDays(now, i - (days - 1)));
    out.push(byDay.get(d.getTime()) ?? 0);
  }
  return out;
}

/** Dart volumeChartPoints: 12 cumulative points across the last 30 days. */
export function volumeChartPoints(sessions: LoggedSession[], now: Date = new Date()): number[] {
  const daily = dailyVolumes(sessions, 30, now);
  const cum: number[] = [];
  let run = 0;
  for (const v of daily) {
    run += v;
    cum.push(run);
  }
  const n = 12;
  return Array.from({ length: n }, (_, i) => {
    const idx = Math.round(((cum.length - 1) * i) / (n - 1));
    return cum[idx] ?? 0;
  });
}

/** Dart _weekStart: the start of the current week for the given week-start day. */
export function weekStartDate(weekStartDay: number, now: Date = new Date()): Date {
  const todayIndex = (dartWeekday(now) - weekStartDay + 7) % 7;
  return shiftDays(dayKey(now), -todayIndex);
}

export function thisWeekSessions(
  sessions: LoggedSession[],
  weekStartDay: number,
  now: Date = new Date(),
): LoggedSession[] {
  const start = weekStartDate(weekStartDay, now).getTime();
  const end = shiftDays(new Date(start), 7).getTime();
  return sessions.filter((s) => {
    const k = dayKey(s.date).getTime();
    return k >= start && k < end;
  });
}

export function sessionsThisWeek(sessions: LoggedSession[], weekStartDay: number, now?: Date): number {
  return thisWeekSessions(sessions, weekStartDay, now).length;
}
export function volumeThisWeekKg(sessions: LoggedSession[], weekStartDay: number, now?: Date): number {
  return thisWeekSessions(sessions, weekStartDay, now).reduce((a, s) => a + s.volume, 0);
}
export function setsThisWeek(sessions: LoggedSession[], weekStartDay: number, now?: Date): number {
  return thisWeekSessions(sessions, weekStartDay, now).reduce((a, s) => a + s.setCount, 0);
}

// ---- Personal records ----------------------------------------------------
function record(id: string, name: string, sets: LoggedSet[]): PersonalRecord {
  const top = (f: (s: LoggedSet) => number): number =>
    sets.reduce((m, s) => Math.max(m, f(s)), 0);
  const order: PrKind[] = [PrKind.weight, PrKind.distance, PrKind.time, PrKind.reps];
  const kind = order.find((k) => top((s) => prScore(k, s)) > 0) ?? PrKind.reps;
  return { id, name, kind, best: top((s) => prScore(kind, s)), oneRm: top((s) => s.oneRm) };
}

/** Dart: personalRecords getter (sorted by kind, then 1RM/best desc). */
export function personalRecords(sessions: LoggedSession[]): PersonalRecord[] {
  const sets = new Map<string, LoggedSet[]>();
  const names = new Map<string, string>();
  for (const s of sessions) {
    for (const e of s.exercises) {
      const list = sets.get(e.id) ?? [];
      list.push(...e.workingSets);
      sets.set(e.id, list);
      names.set(e.id, e.name);
    }
  }
  const out: PersonalRecord[] = [];
  for (const [id, list] of sets) {
    if (list.length > 0) out.push(record(id, names.get(id) as string, list));
  }
  out.sort((a, b) =>
    a.kind !== b.kind
      ? a.kind - b.kind
      : a.kind === PrKind.weight
        ? b.oneRm - a.oneRm
        : b.best - a.best,
  );
  return out;
}

// ---- Per-exercise history & record --------------------------------------
export interface ExerciseLog {
  date: Date;
  ex: LoggedExercise;
}

/** Dart exerciseHistory: every logged occurrence of `id`, newest first. */
export function exerciseHistory(sessions: LoggedSession[], id: string): ExerciseLog[] {
  const out: ExerciseLog[] = [];
  for (const s of sessions) {
    for (const e of s.exercises) if (e.id === id) out.push({ date: s.date, ex: e });
  }
  out.sort((a, b) => b.date.getTime() - a.date.getTime());
  return out;
}

/** Dart exerciseRecord: the PR for one exercise across all its working sets. */
export function exerciseRecord(sessions: LoggedSession[], id: string): PersonalRecord | null {
  const sets = exerciseHistory(sessions, id).flatMap((h) => h.ex.workingSets);
  return sets.length === 0 ? null : record(id, '', sets);
}

// ---- Recovery model ------------------------------------------------------
const RECOVERY_HOURS: Record<string, number> = {
  chest: 60,
  back: 60,
  lowerback: 72,
  quads: 72,
  hamstrings: 72,
  glutes: 72,
  shoulders: 48,
  trapezius: 48,
  biceps: 48,
  triceps: 48,
  forearm: 36,
  calves: 36,
  abdomen: 36,
  obliques: 36,
};
const FULL_FATIGUE = 8;

function tau(muscle: string): number {
  return (RECOVERY_HOURS[muscle] ?? 48) / 3;
}

function setEffort(st: LoggedSet): number {
  const rpe = st.rpe;
  if (rpe == null) return st.kind === SetKind.failure ? 1.2 : 1;
  return Math.min(Math.max((rpe - 5) / 4, 0.4), 1.3);
}

/**
 * Dart: muscleFatigue. `secondaryOf` returns an exercise's secondary muscles
 * (primary counts 1.0, each secondary 0.5), with exponential decay over an
 * 8-day window.
 */
export function muscleFatigue(
  sessions: LoggedSession[],
  secondaryOf: (id: string) => string[],
  now: Date = new Date(),
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) {
    const mins = Math.trunc((now.getTime() - s.date.getTime()) / 60000);
    const hours = mins / 60;
    if (hours < 0 || hours > 24 * 8) continue;
    for (const e of s.exercises) {
      const effort = e.workingSets.reduce((sum, st) => sum + setEffort(st), 0);
      if (effort <= 0) continue;
      const add = (m: string, share: number): void => {
        out[m] = (out[m] ?? 0) + effort * share * Math.exp(-hours / tau(m));
      };
      add(e.primary, 1);
      for (const m of secondaryOf(e.id)) add(m, 0.5);
    }
  }
  return out;
}

export function muscleRecovery(
  sessions: LoggedSession[],
  secondaryOf: (id: string) => string[],
  now: Date = new Date(),
): Record<string, number> {
  const fatigue = muscleFatigue(sessions, secondaryOf, now);
  const out: Record<string, number> = {};
  for (const m of kMuscleIds) {
    out[m] = Math.min(Math.max(1 - (fatigue[m] ?? 0) / FULL_FATIGUE, 0), 1);
  }
  return out;
}

export function overallRecovery(
  sessions: LoggedSession[],
  secondaryOf: (id: string) => string[],
  now: Date = new Date(),
): number {
  const r = muscleRecovery(sessions, secondaryOf, now);
  const vals = Object.values(r);
  if (vals.length === 0) return 100;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100);
}

/** Dart latestBodyweight: the newest bodyweight entry, or null. */
export function latestBodyweight(entries: readonly BodyweightEntry[]): BodyweightEntry | null {
  let best: BodyweightEntry | null = null;
  for (const e of entries) if (best == null || e.date.getTime() > best.date.getTime()) best = e;
  return best;
}

/** Dart bodyweightHistory: newest first. */
export function bodyweightHistory(entries: readonly BodyweightEntry[]): BodyweightEntry[] {
  return [...entries].sort((a, b) => b.date.getTime() - a.date.getTime());
}

/** The bodyweight series oldest-first, for the hero sparkline. */
export function bodyweightSeries(entries: readonly BodyweightEntry[]): number[] {
  return [...entries].sort((a, b) => a.date.getTime() - b.date.getTime()).map((e) => e.kg);
}

/** Dart volume30dKg: total volume over the last 30 days. */
export function volume30dKg(sessions: readonly LoggedSession[], now = new Date()): number {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();
  let total = 0;
  for (const s of sessions) if (s.date.getTime() >= from) total += s.volume;
  return total;
}

export interface TrackedExercise {
  id: string;
  name: string;
  sessions: number;
}

/**
 * Dart trackedExercises: exercises logged with real weight on at least two
 * days, busiest first — the candidates for the strength curve.
 */
export function trackedExercises(sessions: readonly LoggedSession[]): TrackedExercise[] {
  const count = new Map<string, number>();
  const names = new Map<string, string>();
  for (const s of sessions) {
    for (const e of s.exercises) {
      if (e.topWeight <= 0) continue;
      count.set(e.id, (count.get(e.id) ?? 0) + 1);
      names.set(e.id, e.name);
    }
  }
  return [...count]
    .filter(([, n]) => n >= 2)
    .map(([id, n]) => ({ id, name: names.get(id) ?? id, sessions: n }))
    .sort((a, b) => b.sessions - a.sessions);
}

/**
 * The estimated-1RM series for one exercise, oldest first, rounded to 0.1.
 * Dart's own oneRmSeries is uncapped and the progress chart trims it
 * (progress_screen.dart), so the cap lives here because this series only ever
 * feeds that chart. Anything that wants the whole history uses bestLift.
 */
export function oneRmSeries(sessions: readonly LoggedSession[], id: string): number[] {
  const history = exerciseHistory(sessions as LoggedSession[], id).reverse();
  const recent = history.length > 24 ? history.slice(history.length - 24) : history;
  return recent.map((h) => Math.round(h.ex.bestOneRm * 10) / 10);
}

/** Dart profileHandle: the stored handle, else the name squashed to a slug. */
export function profileHandle(data: GymData): string {
  const own = data.collections.profile.handle;
  if (own !== '') return own;
  const from = data.collections.profile.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  return from === '' ? 'gymmane' : from;
}

/** Dart _habitWindowDays: the smart reminder only looks at the last 120 days. */
const HABIT_WINDOW_DAYS = 120;

function recentSessions(
  sessions: readonly LoggedSession[],
  now: Date = new Date(),
): LoggedSession[] {
  const cut = now.getTime() - HABIT_WINDOW_DAYS * 86400000;
  return sessions.filter((s) => s.date.getTime() >= cut);
}

/**
 * Dart usualWeekdays: the days you actually train on, as Dart weekdays. A
 * day counts once it is within 60% of your busiest, and only when that
 * busiest day has at least two workouts on it. Six at most.
 */
export function usualWeekdays(
  sessions: readonly LoggedSession[],
  now: Date = new Date(),
): number[] {
  const counts = new Map<number, number>();
  for (const s of recentSessions(sessions, now)) {
    const wd = s.date.getDay() === 0 ? 7 : s.date.getDay();
    counts.set(wd, (counts.get(wd) ?? 0) + 1);
  }
  if (counts.size === 0) return [];
  const best = Math.max(...counts.values());
  if (best < 2) return [];
  const cut = Math.ceil(best * 0.6);
  const days = [...counts.entries()]
    .filter(([, n]) => n >= cut)
    .map(([wd]) => wd)
    .sort((a, b) => a - b);
  return days.length > 6 ? days.slice(0, 6) : days;
}

/**
 * Dart usualStartMinute: the median start time of your recent workouts,
 * rounded down to a quarter hour. Null until there are three to go on.
 */
export function usualStartMinute(
  sessions: readonly LoggedSession[],
  now: Date = new Date(),
): number | null {
  const starts = recentSessions(sessions, now).map((s) => {
    const start = new Date(s.date.getTime() - s.durationSec * 1000);
    return start.getHours() * 60 + start.getMinutes();
  });
  if (starts.length < 3) return null;
  starts.sort((a, b) => a - b);
  const mid = starts[Math.trunc(starts.length / 2)] ?? 0;
  return Math.trunc(mid / 15) * 15;
}

/** Dart hasTrainingHabit: enough of a pattern for the smart reminder. */
export function hasTrainingHabit(
  sessions: readonly LoggedSession[],
  now: Date = new Date(),
): boolean {
  return usualWeekdays(sessions, now).length > 0 && usualStartMinute(sessions, now) != null;
}

/** Dart sessionsToNextLevel: how many workouts close out the current ten. */
export function sessionsToNextLevel(sessions: readonly LoggedSession[]): number {
  return 10 - (sessions.length % 10);
}

/**
 * Dart liftedSpanOf: a weight as its own value and unit, switching to tonnes
 * (or thousands of pounds) past four digits so the number stays readable.
 */
export function liftedSpanOf(kg: number, units: Units): [string, string] {
  const shown = units.toDisplayWeight(kg);
  if (shown < 1000) return [String(Math.round(shown)), units.units];
  const k = shown / 1000;
  return [
    k >= 10 ? String(Math.round(k)) : fmt(round1(k)),
    units.units === 'kg' ? 't' : `k ${units.units}`,
  ];
}

/** Dart statsYear: everything on the year card is this calendar year. */
export function statsYear(now: Date = new Date()): number {
  return now.getFullYear();
}

/** Dart sessionsByMonth: how many workouts fell in each month this year. */
export function sessionsByMonth(
  sessions: readonly LoggedSession[],
  now: Date = new Date(),
): number[] {
  const out = new Array<number>(12).fill(0);
  const year = statsYear(now);
  for (const s of sessions) {
    if (s.date.getFullYear() === year) {
      const i = s.date.getMonth();
      out[i] = (out[i] ?? 0) + 1;
    }
  }
  return out;
}

/** Dart volumeThisYearKg. */
export function volumeThisYearKg(
  sessions: readonly LoggedSession[],
  now: Date = new Date(),
): number {
  const year = statsYear(now);
  return sessions.filter((s) => s.date.getFullYear() === year).reduce((a, s) => a + s.volume, 0);
}

/** Dart bestMonthThisYear: the busiest month (1..12), or 0 with nothing logged. */
export function bestMonthThisYear(
  sessions: readonly LoggedSession[],
  now: Date = new Date(),
): number {
  const months = sessionsByMonth(sessions, now);
  let best = 0;
  for (let i = 1; i < 12; i++) if ((months[i] ?? 0) > (months[best] ?? 0)) best = i;
  return (months[best] ?? 0) === 0 ? 0 : best + 1;
}

/** Dart trainedSpan: total training time as hours, or days once it passes 48h. */
export function trainedSpan(sessions: readonly LoggedSession[]): [string, 'h' | 'd'] {
  const secs = sessions.reduce((n, s) => n + s.durationSec, 0);
  const hours = Math.trunc(secs / 3600);
  if (hours < 48) return [String(hours), 'h'];
  return [String(Math.trunc(hours / 24)), 'd'];
}

export interface DaySummary {
  exercises: number;
  sets: number;
  volume: number;
  durationSec: number;
  names: string[];
}

/** Dart daySummary: what you did on one day, or null if nothing. */
export function daySummary(
  sessions: readonly LoggedSession[],
  day: Date,
  nameOf: (id: string, fallback: string) => string = (_, fallback) => fallback,
): DaySummary | null {
  const k = dayKey(day).getTime();
  const ofDay = sessions.filter((s) => dayKey(s.date).getTime() === k);
  if (ofDay.length === 0) return null;
  const names: string[] = [];
  for (const s of ofDay) {
    for (const e of s.exercises) {
      const n = nameOf(e.id, e.name);
      if (!names.includes(n)) names.push(n);
    }
  }
  return {
    exercises: names.length,
    sets: ofDay.reduce((a, s) => a + s.setCount, 0),
    volume: ofDay.reduce((a, s) => a + s.volume, 0),
    durationSec: ofDay.reduce((a, s) => a + s.durationSec, 0),
    names,
  };
}

/**
 * Dart bestLift: the heaviest estimated 1RM this exercise has ever reached,
 * across its whole history, or 0 when it has never been logged with weight.
 */
export function bestLift(sessions: readonly LoggedSession[], id: string): number {
  let best = 0;
  for (const h of exerciseHistory(sessions as LoggedSession[], id)) {
    const one = Math.round(h.ex.bestOneRm * 10) / 10;
    if (one > best) best = one;
  }
  return best;
}

/** Dart _dayId: the key a manual check-in is stored under. */
export function dayId(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/**
 * Dart heatmapWeeksFor: the Home heatmap is laid out in whole weeks, not in
 * the last N days. It fills `weeks * 7 - tail` days up to today and then
 * leaves the rest of this week blank (-1), so the columns line up with the
 * week strip above it.
 */
export function heatmapWeeksFor(
  weeks: number,
  weekStartDay: number,
  sessions: LoggedSession[],
  checkinDays: Date[],
  now: Date = new Date(),
): number[] {
  const tail = 6 - todayIndex(weekStartDay, now);
  return [
    ...heatmapLevelsFor(weeks * 7 - tail, sessions, checkinDays, now),
    ...new Array(tail).fill(-1),
  ];
}

/** Dart heatmapWeekDate: the date under cell `i` of that grid. */
export function heatmapWeekDate(
  i: number,
  weekStartDay: number,
  weeks: number = kHeatmapDays / 7,
  now: Date = new Date(),
): Date {
  return shiftDays(weekStartDate(weekStartDay, now), i - (weeks - 1) * 7);
}

/** Dart todayIndex: which column of the week strip today sits in. */
export function todayIndex(weekStartDay: number, now: Date = new Date()): number {
  const dart = now.getDay() === 0 ? 7 : now.getDay();
  return (dart - weekStartDay + 7) % 7;
}

/** Dart dateForWeekday: the date in column `i` of this week's strip. */
export function dateForWeekday(weekStartDay: number, i: number, now: Date = new Date()): Date {
  const start = weekStartDate(weekStartDay, now);
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
}

/** Dart _hasSessionOn. */
export function hasSessionOn(sessions: readonly LoggedSession[], day: Date): boolean {
  return sessions.some(
    (s) =>
      s.date.getFullYear() === day.getFullYear() &&
      s.date.getMonth() === day.getMonth() &&
      s.date.getDate() === day.getDate(),
  );
}

/** Dart isDayDone: a logged session that day, or a manual check-in. */
export function isDayDone(data: GymData, i: number, now: Date = new Date()): boolean {
  const d = dateForWeekday(data.settings.weekStartDay, i, now);
  return hasSessionOn(data.collections.sessions, d) || data.settings.checkins.includes(dayId(d));
}

/** Dart daysDoneThisWeek. */
export function daysDoneThisWeek(data: GymData, now: Date = new Date()): number {
  let n = 0;
  for (let i = 0; i < 7; i++) if (isDayDone(data, i, now)) n++;
  return n;
}

/** Dart weeklyTarget: your weekly goal, defaulting to 4. */
function targetFor(data: GymData): number {
  const g = data.collections.profile.weeklyGoal;
  return g <= 0 ? 4 : g;
}

/** Dart goalPct: how much of the weekly goal is done, 0..100. */
export function goalPct(data: GymData, now: Date = new Date()): number {
  const target = targetFor(data);
  return Math.min(100, Math.max(0, Math.round((daysDoneThisWeek(data, now) / target) * 100)));
}

/**
 * Dart prsThisWeek: how many exercises set their all-time best this week.
 * The best is found across the whole history, then counted if it happens to
 * fall inside this week — so beating an old record counts, matching one does not.
 */
export function prsThisWeek(data: GymData, now: Date = new Date()): number {
  const kinds = new Map(personalRecords(data.collections.sessions).map((r) => [r.id, r.kind]));
  const bestScore = new Map<string, number>();
  const bestDate = new Map<string, Date>();
  for (const s of data.collections.sessions) {
    for (const e of s.exercises) {
      const kind = kinds.get(e.id);
      if (kind == null) continue;
      for (const st of e.workingSets) {
        const score = kind === PrKind.weight ? st.oneRm : prScore(kind, st);
        if (score > (bestScore.get(e.id) ?? 0)) {
          bestScore.set(e.id, score);
          bestDate.set(e.id, s.date);
        }
      }
    }
  }
  const start = weekStartDate(data.settings.weekStartDay, now);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
  let n = 0;
  for (const d of bestDate.values()) {
    const k = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (k >= start && k < end) n++;
  }
  return n;
}
