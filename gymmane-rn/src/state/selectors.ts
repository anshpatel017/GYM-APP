/** Pure selectors over GymData, reusing the ported stats logic. */
import type { GymData } from '../persistence/gymData';
import type { PersonalRecord } from '../models/workout';
import { athleteLevel, currentStreak, personalRecords, totalVolumeKg } from '../stats/stats';

/** Dart _checkinDays: "y-m-d" strings → local midnight Dates. */
export function checkinDates(data: GymData): Date[] {
  const out: Date[] = [];
  for (const id of data.settings.checkins) {
    const p = id.split('-');
    if (p.length !== 3) continue;
    const y = Number(p[0]);
    const m = Number(p[1]);
    const d = Number(p[2]);
    if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) out.push(new Date(y, m - 1, d));
  }
  return out;
}

export function weeklyPlanWeekdays(data: GymData): Set<number> {
  return new Set(Object.keys(data.settings.weeklyPlan).map((k) => Number(k)));
}

export function level(data: GymData): number {
  return athleteLevel(data.collections.sessions.length);
}

export function streak(data: GymData, now?: Date): number {
  return currentStreak(data.collections.sessions, checkinDates(data), weeklyPlanWeekdays(data), now);
}

export function volumeKg(data: GymData): number {
  return totalVolumeKg(data.collections.sessions);
}

export function records(data: GymData): PersonalRecord[] {
  return personalRecords(data.collections.sessions);
}

/** Dart weeklyTarget: the profile goal, or 4 when unset. */
export function weeklyTarget(data: GymData): number {
  const g = data.collections.profile.weeklyGoal;
  return g <= 0 ? 4 : g;
}

export function totalSessions(data: GymData): number {
  return data.collections.sessions.length;
}
