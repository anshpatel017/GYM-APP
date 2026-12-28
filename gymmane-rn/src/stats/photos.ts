/**
 * Progress-photo scheduling, ported from lib/state/timeline_state.dart:
 * how long until the next photo is due, given the reminder interval and the
 * newest entry you have.
 */
import type { GymData } from '../persistence/gymData';
import type { ProgressEntry } from '../models/progressShot';
import type { LoggedSession } from '../models/workout';
import { muscleHeatBetween } from './muscleSets';
import { daysBetween } from '../utils/num';
import type { TFunction } from '../i18n/useT';

/** Dart timeline: entries that actually carry a photo, newest first. */
export function photoTimeline(data: GymData): ProgressEntry[] {
  return data.collections.shots.filter((e) => !e.isEmpty).sort((a, b) => b.date.getTime() - a.date.getTime());
}

/** Dart nextPhotoDue: the interval added to your last photo's day. */
export function nextPhotoDue(data: GymData): Date | null {
  const every = data.settings.photoIntervalDays;
  if (every <= 0) return null;
  const last = photoTimeline(data)[0];
  if (last == null) return null;
  return new Date(last.date.getFullYear(), last.date.getMonth(), last.date.getDate() + every);
}

/** Dart daysUntilPhoto: null when no photo is scheduled, else days from today. */
export function daysUntilPhoto(data: GymData, now = new Date()): number | null {
  const due = nextPhotoDue(data);
  return due == null ? null : daysBetween(now, due);
}

/** Dart photoDue: the day has come (or gone). */
export function photoDue(data: GymData, now = new Date()): boolean {
  const left = daysUntilPhoto(data, now);
  return left != null && left <= 0;
}

/** Dart l10n photoInterval(days): "Never" at zero, else "Every N days". */
export function photoIntervalLabel(days: number, t: TFunction): string {
  return days <= 0 ? t('photoEveryOff') : t('photoEveryDays', { n: days });
}

/** Dart kPhotoIntervals: the interval buttons, "off" first. */
export const kPhotoIntervals = [0, 15, 30, 60, 90] as const;

/** Dart bodyWindowDays: the body timeline falls back to 30 when photos are off. */
export function bodyWindowDays(data: GymData): number {
  const every = data.settings.photoIntervalDays;
  return every > 0 ? every : 30;
}

/** One block of the body timeline: the window, how hard each muscle was worked. */
export interface BodyWindow {
  from: Date;
  to: Date;
  heat: Record<string, number>;
  sessions: number;
  volume: number;
}

/**
 * Dart `bodyWindows`: walk back from today in `step`-day blocks until the
 * first session, keeping at most twelve. A block with no sessions is dropped
 * — except the newest, so the screen always opens on the window you are in
 * rather than on the last one you trained in.
 */
export function bodyWindows(
  sessions: readonly LoggedSession[],
  step: number,
  now = new Date(),
): BodyWindow[] {
  if (sessions.length === 0) return [];
  const day = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const first = day(
    sessions.reduce((a, b) => (a.date.getTime() <= b.date.getTime() ? a : b)).date,
  );
  const out: BodyWindow[] = [];
  let to = day(now);

  while (to.getTime() >= first.getTime() && out.length < 12) {
    const from = new Date(to.getFullYear(), to.getMonth(), to.getDate() - (step - 1));
    let count = 0;
    let volume = 0;
    for (const s of sessions) {
      const d = day(s.date).getTime();
      if (d < from.getTime() || d > to.getTime()) continue;
      count++;
      volume += s.volume;
    }
    if (count > 0 || out.length === 0) {
      out.push({ from, to, heat: muscleHeatBetween(sessions, from, to), sessions: count, volume });
    }
    to = new Date(from.getFullYear(), from.getMonth(), from.getDate() - 1);
  }
  return out;
}
