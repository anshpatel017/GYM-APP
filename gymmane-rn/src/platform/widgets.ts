/**
 * Platform-neutral contract for the home-screen widgets.
 * widgets.native.ts talks to our Kotlin WidgetStore.
 */
export type TodayWidget = {
  streak: number;
  done: boolean;
  planned: boolean;
  rest: boolean;
};

export type WeekWidget = {
  /** Seven characters, '1' for a day that is done. Dart's week_done. */
  weekDone: string;
  /** Seven weekday initials joined with "|", in the user's week order. */
  weekInitials: string;
  weekCount: number;
  weekGoal: number;
};

export type StatsWidget = {
  goalPct: number;
  /** Labels come from the app so the widget follows its language, not the OS. */
  lStreak: string;
  lDays: string;
  lWeek: string;
  lGoal: string;
};

export type HeatmapWidget = {
  /** One character per declared cell, column-major: '-' draws nothing, else
   *  the level as a digit. Dart sizes its grid at runtime; ours is fixed. */
  heatLevels: string;
  /** The app's own colours, "#rrggbb,..." with the empty level first, so the
   *  widget follows the active theme and heat tone. */
  heatPalette: string;
};

export type BodyWidget = {
  /** One resolved colour per muscle, in the catalogue's key order. */
  bodyMuscles: string;
  /** Body outline, its highlights, then the four legend swatches. */
  bodyChrome: string;
  bodyLabel: string;
  bodyDays: string;
};

export type WidgetPayload = TodayWidget &
  WeekWidget &
  StatsWidget &
  HeatmapWidget &
  BodyWidget;

export function updateWidgets(_v: WidgetPayload): void {}

/**
 * The five providers Dart offers from Settings, in its own order, with the
 * class name the launcher needs. Shared so the screen cannot invent one.
 */
export const PINNABLE_WIDGETS = [
  { key: 'addActivityWidget', provider: 'HeatmapWidgetProvider', icon: 'squaresFour' },
  { key: 'addStatsWidget', provider: 'StatsWidgetProvider', icon: 'chartBar' },
  { key: 'addBodyWidget', provider: 'BodyWidgetProvider', icon: 'person' },
  { key: 'addTodayWidget', provider: 'TodayWidgetProvider', icon: 'checkCircle' },
  { key: 'addWeekWidget', provider: 'WeekWidgetProvider', icon: 'calendarCheck' },
] as const;

/**
 * Ask the launcher to offer this widget for placing. False means it could not
 * be offered — too old an Android, a launcher that does not do it, or the
 * request was refused — and the caller should point at the launcher's own
 * widget menu instead, as Dart does.
 */
export async function requestPinWidget(_provider: string): Promise<boolean> {
  return false;
}
