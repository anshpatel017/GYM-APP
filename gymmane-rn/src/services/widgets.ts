/**
 * What the Today widget shows, ported from Dart's TodayWidgetView inputs
 * (done / planned / rest / streak) as computed in home_widget_bridge.dart.
 *
 * Kept pure so the day logic can be tested without a home screen.
 */
import type { TodayWidget } from '../platform/widgets';
import { heatColor, heatLevelColor, heatLevels, heatRamp, lerpColor } from '../theme/heat';
import { bodySvg } from '../catalog/bodySvg';
import { titleCase } from '../utils/format';
import type { GymColors } from '../theme/tokens';

/** Dart weekday: Mon=1..Sun=7, from a JS Date. */
function dartWeekday(d: Date): number {
  const js = d.getDay();
  return js === 0 ? 7 : js;
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function todayWidget(args: {
  /** Dates of logged sessions. */
  sessionDates: readonly Date[];
  /** Weekdays (Dart 1..7) that carry a routine in the weekly plan. */
  plannedWeekdays: ReadonlySet<number>;
  streak: number;
  now?: Date;
}): TodayWidget {
  const now = args.now ?? new Date();
  const today = dayKey(now);
  const done = args.sessionDates.some((d) => dayKey(d) === today);
  // Dart: a day carrying a routine is "planned"; one that does not, with a
  // plan that exists at all, reads as a rest day.
  const planned = args.plannedWeekdays.has(dartWeekday(now));
  const rest = !planned && args.plannedWeekdays.size > 0;
  return { streak: args.streak, done, planned, rest };
}

/**
 * What the Week widget shows, ported from WeekWidgetView: the seven days of
 * the user's week in their own order, how many are done, and the goal.
 */
export function weekWidget(args: {
  /** done[i] for the i-th day of the week, already in week order. */
  done: readonly boolean[];
  /** The weekday initial for each of those days, already localised. */
  initials: readonly string[];
  goal: number;
}): {
  weekDone: string;
  weekInitials: string;
  weekCount: number;
  weekGoal: number;
} {
  const done = Array.from({ length: 7 }, (_, i) => (args.done[i] === true ? '1' : '0')).join('');
  const initials = Array.from({ length: 7 }, (_, i) => args.initials[i] ?? '').join('|');
  return {
    weekDone: done,
    weekInitials: initials,
    weekCount: done.split('').filter((c) => c === '1').length,
    // Dart weeklyTarget: the profile goal, or 4 when unset.
    weekGoal: args.goal > 0 ? args.goal : 4,
  };
}

/**
 * What the Stats widget shows, from StatsWidgetView's inputs.
 *
 * Dart title-cases the STREAK heading alone — `Text(titleCase(t.streakCaps))`
 * — and hands the two chip labels to `_chip` untouched, so they stay in the
 * caps the translation gives them. It uses the shared `titleCase`, which
 * leaves short acronyms and anything with a digit alone; a local lowercasing
 * helper here would read "Streak" the same but diverge on other languages.
 */
export function statsWidget(args: {
  goalPct: number;
  streakCaps: string;
  daysUnit: string;
  thisWeek: string;
  goal: string;
}): {
  goalPct: number;
  lStreak: string;
  lDays: string;
  lWeek: string;
  lGoal: string;
} {
  return {
    goalPct: Math.min(100, Math.max(0, Math.round(args.goalPct))),
    lStreak: titleCase(args.streakCaps),
    lDays: args.daysUnit,
    lWeek: args.thisWeek,
    lGoal: args.goal,
  };
}

/**
 * What the Heatmap widget shows, ported from HeatmapWidgetView.
 *
 * Flutter renders that view to a PNG and so can size the grid to the widget;
 * our RemoteViews grid is declared at a fixed size, so the window Flutter
 * computes at runtime is computed here instead. `levels` is the full series
 * from heatmapWeeksFor, `cols` x `rows` the declared grid.
 *
 * The result is one character per cell, column-major, matching Dart's
 * levelAt(col, row) -- '-' where Dart draws nothing, else the level as a
 * digit -- plus the colours already resolved from the active theme and heat
 * tone, so the ramp is not duplicated in Kotlin.
 */
export function heatmapWidget(args: {
  levels: readonly number[];
  colors: GymColors;
  tone: string;
  streak: number;
  cols?: number;
  rows?: number;
}): { heatLevels: string; heatPalette: string } {
  const rows = args.rows ?? 7;
  const cols = args.cols ?? 13;
  const need = cols * rows;
  // Dart: sublist(max(0, length - need)) -- the most recent cells win.
  const start = Math.max(0, args.levels.length - need);
  const window = args.levels.slice(start);
  const offset = need - window.length;

  let out = '';
  for (let i = 0; i < need; i++) {
    const idx = i - offset;
    // Dart levelAt returns 0 outside the window, not -1: a short series pads
    // with empty cells, and only an explicit -1 (this week's future days)
    // draws nothing.
    const level = idx >= 0 && idx < window.length ? (window[idx] as number) : 0;
    out += level < 0 ? '-' : String(Math.min(heatLevels, Math.max(0, Math.round(level))));
  }

  // Dart _heat: 0 is heatEmpty, 1..heatLevels walk the ramp for the tone.
  const palette = [args.colors.heatEmpty, ...heatRamp(args.colors, args.tone)];
  return { heatLevels: out, heatPalette: palette.join(',') };
}

/**
 * What the muscle-map widget shows, ported from BodyWidgetView.
 *
 * Flutter paints the art on one canvas and asks a colour function per muscle;
 * our RemoteViews art is one tinted layer per muscle, so the colours are
 * resolved here and sent in the catalogue's own key order — the order the
 * provider's generated layer table is in, so the two cannot drift.
 *
 * `chrome` is everything that is not a muscle, in the order the provider
 * reads it: the body outline, its highlights, then Dart's four legend
 * swatches.
 */
export function bodyWidget(args: {
  /** muscleHeatOver(sessions, days): 0..1 per muscle id. */
  intensity: Readonly<Record<string, number>>;
  colors: GymColors;
  tone: string;
  /** titleCase(t('muscleMap')) and t('daysShort', { n: days }). */
  label: string;
  days: string;
  /** Defaults to the catalogue's key order. */
  muscleIds?: readonly string[];
}): { bodyMuscles: string; bodyChrome: string; bodyLabel: string; bodyDays: string } {
  const ids = args.muscleIds ?? Object.keys(bodySvg.fills);
  // Dart BodyHeatArt: color(id) => heatColor(gc, intensity[id] ?? 0), which
  // falls back to idleMuscle at level 0 rather than to heatEmpty.
  const muscles = ids.map((id) => heatColor(args.colors, args.intensity[id] ?? 0, args.tone));

  // Dart BodyPainter: bodyBaseMain is bgRaised2, bodyBaseLite lerps that
  // 0.14 towards textTertiary.
  const chrome = [
    args.colors.bgRaised2,
    lerpColor(args.colors.bgRaised2, args.colors.textTertiary, 0.14),
    // The legend: heatLevelColor(gc, i) for i = 1..heatLevels.
    ...Array.from({ length: heatLevels }, (_, i) => heatLevelColor(args.colors, i + 1, args.tone)),
  ];

  return {
    bodyMuscles: muscles.join(','),
    bodyChrome: chrome.join(','),
    bodyLabel: args.label,
    bodyDays: args.days,
  };
}
