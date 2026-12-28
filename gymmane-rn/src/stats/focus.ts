import { type GymData } from '../persistence/gymData';
import { type LoggedSession } from '../models/workout';

/** Dart muscleFamily: which of push / pull / legs / core a muscle belongs to. */
export function muscleFamily(muscleId: string): string {
  switch (muscleId) {
    case 'chest':
    case 'shoulders':
    case 'triceps':
      return 'push';
    case 'back':
    case 'lowerback':
    case 'trapezius':
    case 'biceps':
    case 'forearm':
      return 'pull';
    case 'quads':
    case 'hamstrings':
    case 'glutes':
    case 'calves':
      return 'legs';
    default:
      return 'core';
  }
}

/** Dart _habitWindowDays. */
const HABIT_WINDOW_DAYS = 120;

/** Dart _recentSessions: the window the habit check looks at. */
function recentSessions(sessions: readonly LoggedSession[], now: Date): LoggedSession[] {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - HABIT_WINDOW_DAYS).getTime();
  return sessions.filter((s) => s.date.getTime() >= from);
}

function jsWeekday(d: Date): number {
  return d.getDay() === 0 ? 7 : d.getDay();
}

/**
 * Dart familyOnWeekday: what you usually train on this weekday, by volume —
 * but only once there are at least two such sessions to go on.
 */
export function familyOnWeekday(sessions: readonly LoggedSession[], weekday: number, now = new Date()): string | null {
  const onDay = recentSessions(sessions, now).filter((s) => jsWeekday(s.date) === weekday);
  if (onDay.length < 2) return null;
  const volume = new Map<string, number>();
  for (const s of onDay) {
    for (const e of s.exercises) {
      const f = muscleFamily(e.primary);
      volume.set(f, (volume.get(f) ?? 0) + e.volume);
    }
  }
  if (volume.size === 0) return null;
  return [...volume].reduce((a, b) => (a[1] >= b[1] ? a : b))[0];
}

export interface Focus {
  /** ARB key for the headline, e.g. pushDay. */
  titleKey: string;
  /** ARB key for the sub-line, or null when it is the habit line. */
  subtitleKey: string | null;
  /** true when the sub-line should read "you usually train <weekday>". */
  habit: boolean;
  muscles: string[];
}

const TABLE: Record<string, Focus> = {
  push: { titleKey: 'pushDay', subtitleKey: 'pushFocus', habit: false, muscles: ['chest', 'shoulders', 'triceps'] },
  pull: { titleKey: 'pullDay', subtitleKey: 'pullFocus', habit: false, muscles: ['back', 'biceps', 'trapezius'] },
  legs: { titleKey: 'legDay', subtitleKey: 'legFocus', habit: false, muscles: ['quads', 'hamstrings', 'glutes'] },
};

const ORDER = ['push', 'pull', 'legs'];

/**
 * Dart suggestedFocus: your usual split for this weekday if you have one (and
 * you did not already train it in the last day), otherwise the family after
 * whatever you trained last.
 */
export function suggestedFocus(data: GymData, now = new Date()): Focus {
  const sessions = data.collections.sessions;
  let last = '';
  let lastWasRecent = false;

  if (sessions.length > 0) {
    const s = sessions.reduce((a, b) => (a.date.getTime() >= b.date.getTime() ? a : b));
    const days = Math.floor((dayStart(now).getTime() - dayStart(s.date).getTime()) / 86400000);
    lastWasRecent = days <= 1;
    const fam = new Map<string, number>();
    for (const e of s.exercises) {
      const f = muscleFamily(e.primary);
      fam.set(f, (fam.get(f) ?? 0) + e.volume);
    }
    if (fam.size > 0) last = [...fam].reduce((a, b) => (a[1] >= b[1] ? a : b))[0];
  }

  const today = jsWeekday(now);
  const habit = familyOnWeekday(sessions, today, now);
  if (habit != null && ORDER.includes(habit) && !(lastWasRecent && habit === last)) {
    const picked = TABLE[habit]!;
    return { ...picked, subtitleKey: null, habit: true };
  }

  const idx = ORDER.indexOf(last);
  const next = idx >= 0 ? ORDER[(idx + 1) % ORDER.length]! : ORDER[today % 3]!;
  return TABLE[next]!;
}

function dayStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
