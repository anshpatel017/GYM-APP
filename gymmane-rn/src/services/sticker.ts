/**
 * The sticker editor's own numbers and palette, ported from
 * lib/screens/sticker_screen.dart.
 *
 * Kept apart from the screen so the clock, the swatches and the
 * light-or-dark decision can be tested without a canvas.
 */
import type { GymColors } from '../theme/tokens';
import type { LoggedExercise, LoggedSession, LoggedSet } from '../models/workout';
import type { Units } from '../utils/units';
import { loggedSetLabel } from '../utils/format';

/** Dart `_base`: the sticker is authored against a 360-wide stage. */
export const STICKER_BASE = 360;

/** Dart `_widths[layout]`: one width per layout button. */
export const STICKER_WIDTHS = [230, 300, 260, 280, 280, 320] as const;

/** Dart's layout buttons: six, one per entry in STICKER_WIDTHS. */
export const STICKER_LAYOUTS = 6;

/** Dart `_scale.clamp(0.45, 2.6)`. */
export const STICKER_MIN_SCALE = 0.45;
export const STICKER_MAX_SCALE = 2.6;

/**
 * Dart `durationClock`: h:mm:ss past the hour, m:ss below it — the sticker
 * wants a clock, not the "1h 20m" the rest of the app uses.
 */
export function durationClock(sec: number): string {
  const n = Math.max(0, Math.floor(sec));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const s = n % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Dart `_swatches(gc)`, in its order. */
export function stickerSwatches(c: GymColors): string[] {
  return ['#FFFFFF', '#111111', c.accent, c.brass, c.sage, '#E8E1D7'];
}

/**
 * Dart `_light`: `color.computeLuminance() > 0.5`. It decides two things —
 * whether the text carries a drop shadow, and whether the panel behind it is
 * black or white — so a pale sticker stays readable on a pale photo.
 */
export function isLightSwatch(hex: string): boolean {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return false;
  const lin = (v: number): number => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  const r = lin(parseInt(m[1] as string, 16));
  const g = lin(parseInt(m[2] as string, 16));
  const b = lin(parseInt(m[3] as string, 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
}

/** Dart clamps the sticker's centre to the stage. */
export function clampPos(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.min(1, Math.max(0, x)),
    y: Math.min(1, Math.max(0, y)),
  };
}

/** Dart `_startScale * d.scale` clamped. */
export function clampScale(v: number): number {
  return Math.min(STICKER_MAX_SCALE, Math.max(STICKER_MIN_SCALE, v));
}

/**
 * Dart `_best(e)`: the exercise's top set, by weight × (reps + 1), shown as
 * "weight × reps" when it is a plain lifted set and through loggedSetLabel
 * when it is timed or a distance.
 *
 * Dart falls back to `e.sets` when nothing counts as a working set, so an
 * exercise logged entirely as warm-ups still names its best set.
 */
export function topSetLabel(e: LoggedExercise, u: Units): string {
  const sets = e.workingSets.length === 0 ? e.sets : e.workingSets;
  if (sets.length === 0) return '';
  let top = sets[0] as LoggedSet;
  for (const s of sets) {
    if (s.weight * (s.reps + 1) >= top.weight * (top.reps + 1)) top = s;
  }
  if (top.weight > 0 && top.reps > 0 && (top.km ?? 0) <= 0) {
    return `${u.weightLabel(top.weight)} × ${top.reps}`;
  }
  return loggedSetLabel(top, u);
}

/**
 * Dart's streak body: which of this week's seven days were trained, counting
 * from the user's own week start. A day with two sessions counts once, which
 * is why Dart collects into a Set.
 */
export function weekTrainedFlags(sessions: readonly LoggedSession[], start: Date): boolean[] {
  const out = [false, false, false, false, false, false, false];
  const from = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  for (const s of sessions) {
    const d = new Date(s.date.getFullYear(), s.date.getMonth(), s.date.getDate()).getTime();
    const i = Math.round((d - from) / 86400000);
    if (i >= 0 && i < 7) out[i] = true;
  }
  return out;
}

/** Which column is today, or -1 when today is outside the shown week. */
export function weekTodayIndex(start: Date, now: Date = new Date()): number {
  const from = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const i = Math.round((d - from) / 86400000);
  return i >= 0 && i < 7 ? i : -1;
}
