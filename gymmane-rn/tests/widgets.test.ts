/**
 * Dart parity for the Today widget's inputs (TodayWidgetView: done / planned /
 * rest / streak, as home_widget_bridge.dart computes them).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { bodyWidget, heatmapWidget, todayWidget } from '../src/services/widgets';
import { PINNABLE_WIDGETS } from '../src/platform/widgets';
import { heatColor, heatLevelColor, heatRamp, idleMuscle, lerpColor } from '../src/theme/heat';
import { bodySvg } from '../src/catalog/bodySvg';
import { palettes } from '../src/theme/tokens';

// A Wednesday.
const now = new Date(2026, 10, 18, 10, 0, 0);

describe('todayWidget', () => {
  it('is planned on a weekday the plan covers', () => {
    const v = todayWidget({
      sessionDates: [],
      plannedWeekdays: new Set([3]), // Wednesday
      streak: 4,
      now,
    });
    expect(v).toEqual({ streak: 4, done: false, planned: true, rest: false });
  });

  it('reads as a rest day when a plan exists but not for today', () => {
    const v = todayWidget({
      sessionDates: [],
      plannedWeekdays: new Set([1, 5]),
      streak: 0,
      now,
    });
    expect(v.planned).toBe(false);
    expect(v.rest).toBe(true);
  });

  it('is neither planned nor rest when there is no plan at all', () => {
    const v = todayWidget({ sessionDates: [], plannedWeekdays: new Set(), streak: 0, now });
    expect(v.planned).toBe(false);
    expect(v.rest).toBe(false);
  });

  it('is done once a session is logged today', () => {
    const v = todayWidget({
      sessionDates: [new Date(2026, 10, 18, 7, 30)],
      plannedWeekdays: new Set([3]),
      streak: 5,
      now,
    });
    expect(v.done).toBe(true);
  });

  it('ignores a session from another day', () => {
    const v = todayWidget({
      sessionDates: [new Date(2026, 10, 17, 7, 30)],
      plannedWeekdays: new Set([3]),
      streak: 5,
      now,
    });
    expect(v.done).toBe(false);
  });

  it('maps Sunday to Dart weekday 7', () => {
    const sunday = new Date(2026, 10, 22, 10, 0, 0);
    const v = todayWidget({
      sessionDates: [],
      plannedWeekdays: new Set([7]),
      streak: 0,
      now: sunday,
    });
    expect(v.planned).toBe(true);
  });
});

/**
 * Dart parity for WeekWidgetView's inputs.
 */
import { weekWidget } from '../src/services/widgets';

describe('weekWidget', () => {
  it('packs the week as Dart’s run of 1s and 0s', () => {
    const w = weekWidget({
      done: [true, false, true, false, false, false, false],
      initials: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
      goal: 4,
    });
    expect(w.weekDone).toBe('1010000');
    expect(w.weekCount).toBe(2);
    expect(w.weekInitials).toBe('M|T|W|T|F|S|S');
  });

  it('pads a short week out to seven, rather than drawing a gap', () => {
    const w = weekWidget({ done: [true], initials: ['M'], goal: 3 });
    expect(w.weekDone).toHaveLength(7);
    expect(w.weekDone).toBe('1000000');
    expect(w.weekInitials.split('|')).toHaveLength(7);
  });

  it('falls back to Dart’s weeklyTarget default of 4', () => {
    expect(weekWidget({ done: [], initials: [], goal: 0 }).weekGoal).toBe(4);
    expect(weekWidget({ done: [], initials: [], goal: -2 }).weekGoal).toBe(4);
    expect(weekWidget({ done: [], initials: [], goal: 6 }).weekGoal).toBe(6);
  });

  it('counts a full week', () => {
    const w = weekWidget({
      done: [true, true, true, true, true, true, true],
      initials: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
      goal: 4,
    });
    expect(w.weekCount).toBe(7);
  });

  it('keeps multi-character initials, which some locales need', () => {
    const w = weekWidget({
      done: [],
      initials: ['月', '火', '水', '木', '金', '土', '日'],
      goal: 4,
    });
    expect(w.weekInitials.split('|')[0]).toBe('月');
  });
});

/**
 * Dart parity for StatsWidgetView's inputs.
 */
import { statsWidget } from '../src/services/widgets';

describe('statsWidget', () => {
  it('title-cases the STREAK heading and leaves the chip labels in caps', () => {
    const v = statsWidget({
      goalPct: 50,
      streakCaps: 'STREAK',
      daysUnit: 'days',
      thisWeek: 'THIS WEEK',
      goal: 'GOAL',
    });
    // Dart: Text(titleCase(t.streakCaps)) for the heading, but _chip takes
    // t.thisWeek and t.goal untouched.
    expect(v.lStreak).toBe('Streak');
    expect(v.lWeek).toBe('THIS WEEK');
    expect(v.lGoal).toBe('GOAL');
    expect(v.lDays).toBe('days');
  });

  it("uses the shared titleCase, so a short acronym heading is left alone", () => {
    const base = { goalPct: 0, daysUnit: 'd', thisWeek: 'W', goal: 'G' };
    // Dart titleCase bails on <= 4 characters without a space, and on digits.
    expect(statsWidget({ ...base, streakCaps: 'PR' }).lStreak).toBe('PR');
    expect(statsWidget({ ...base, streakCaps: 'TOP 5' }).lStreak).toBe('TOP 5');
  });

  it('clamps the goal percentage to 0..100, as Dart does', () => {
    const base = { streakCaps: 'S', daysUnit: 'd', thisWeek: 'w', goal: 'g' };
    expect(statsWidget({ ...base, goalPct: 150 }).goalPct).toBe(100);
    expect(statsWidget({ ...base, goalPct: -20 }).goalPct).toBe(0);
    expect(statsWidget({ ...base, goalPct: 62.4 }).goalPct).toBe(62);
  });

  it('leaves a translated label alone apart from its case', () => {
    const v = statsWidget({
      goalPct: 0,
      streakCaps: 'RACHA',
      daysUnit: 'días',
      thisWeek: 'ESTA SEMANA',
      goal: 'META',
    });
    expect(v.lStreak).toBe('Racha');
    expect(v.lWeek).toBe('ESTA SEMANA');
    expect(v.lDays).toBe('días');
  });
});

describe('heatmapWidget', () => {
  const colors = palettes.dark;

  it('windows the series to the grid, keeping the most recent cells', () => {
    // 1..200, so the value of a cell says where it came from.
    const levels = Array.from({ length: 200 }, (_, i) => (i % 5));
    const { heatLevels } = heatmapWidget({ levels, colors, tone: 'ember', streak: 0, cols: 3, rows: 7 });
    expect(heatLevels).toHaveLength(21);
    // Dart: sublist(200 - 21) then levelAt(c, r) = window[c * rows + r].
    expect(heatLevels).toBe(levels.slice(179).map(String).join(''));
  });

  it('pads a short series with empty cells, as Dart levelAt does', () => {
    const { heatLevels } = heatmapWidget({
      levels: [1, 2, 3],
      colors,
      tone: 'ember',
      streak: 0,
      cols: 1,
      rows: 7,
    });
    // Dart returns 0 outside the window, so the gap reads as heatEmpty, and
    // the three days land at the end.
    expect(heatLevels).toBe('0000123');
  });

  it("draws nothing for Dart's -1 future days", () => {
    const { heatLevels } = heatmapWidget({
      levels: [1, 2, 3, 4, -1, -1, -1],
      colors,
      tone: 'ember',
      streak: 0,
      cols: 1,
      rows: 7,
    });
    expect(heatLevels).toBe('1234---');
  });

  it('clamps a level above the ramp rather than dropping the cell', () => {
    const { heatLevels } = heatmapWidget({
      levels: [9, 0, 0, 0, 0, 0, 0],
      colors,
      tone: 'ember',
      streak: 0,
      cols: 1,
      rows: 7,
    });
    expect(heatLevels.charAt(0)).toBe('4');
  });

  it('sends heatEmpty first, then the ramp for the chosen tone', () => {
    const { heatPalette } = heatmapWidget({
      levels: [],
      colors,
      tone: 'blue',
      streak: 0,
      cols: 1,
      rows: 7,
    });
    expect(heatPalette.split(',')).toEqual([colors.heatEmpty, ...heatRamp(colors, 'blue')]);
  });

  it('defaults to the 13 x 7 grid the layout declares', () => {
    const { heatLevels } = heatmapWidget({ levels: [], colors, tone: 'ember', streak: 0 });
    expect(heatLevels).toHaveLength(91);
  });
});

describe('bodyWidget', () => {
  const colors = palettes.dark;
  const base = { colors, tone: 'ember', label: 'Muscle map', days: '7d' } as const;

  it('sends one colour per muscle, in the catalogue order the provider is generated from', () => {
    const ids = Object.keys(bodySvg.fills);
    const { bodyMuscles } = bodyWidget({ ...base, intensity: {} });
    expect(bodyMuscles.split(',')).toHaveLength(ids.length);
    // The Kotlin layer table is generated from this same key order, so this
    // test is what keeps the two from drifting.
    expect(ids).toEqual([
      'biceps', 'forearm', 'chest', 'triceps', 'abdomen', 'obliques', 'quads',
      'shoulders', 'calves', 'trapezius', 'back', 'lowerback', 'hamstrings', 'glutes',
    ]);
  });

  it('falls back to idleMuscle for a muscle with no work, as Dart heatColor does', () => {
    const { bodyMuscles } = bodyWidget({ ...base, intensity: {} });
    const idle = idleMuscle(colors);
    expect(bodyMuscles.split(',').every((x) => x === idle)).toBe(true);
  });

  it('walks the ramp with intensity', () => {
    const ids = Object.keys(bodySvg.fills);
    const { bodyMuscles } = bodyWidget({ ...base, intensity: { [ids[0] as string]: 1 } });
    const got = bodyMuscles.split(',');
    expect(got[0]).toBe(heatColor(colors, 1, 'ember'));
    expect(got[0]).not.toBe(idleMuscle(colors));
    expect(got[1]).toBe(idleMuscle(colors));
  });

  it('follows the chosen heat tone', () => {
    const ids = Object.keys(bodySvg.fills);
    const hot = { [ids[0] as string]: 1 };
    const ember = bodyWidget({ ...base, intensity: hot }).bodyMuscles.split(',')[0];
    const blue = bodyWidget({ ...base, tone: 'blue', intensity: hot }).bodyMuscles.split(',')[0];
    expect(blue).not.toBe(ember);
    expect(blue).toBe(heatColor(colors, 1, 'blue'));
  });

  it("sends Dart's chrome in the order the provider reads it", () => {
    const { bodyChrome } = bodyWidget({ ...base, intensity: {} });
    expect(bodyChrome.split(',')).toEqual([
      colors.bgRaised2,
      lerpColor(colors.bgRaised2, colors.textTertiary, 0.14),
      heatLevelColor(colors, 1, 'ember'),
      heatLevelColor(colors, 2, 'ember'),
      heatLevelColor(colors, 3, 'ember'),
      heatLevelColor(colors, 4, 'ember'),
    ]);
  });

  it('passes the labels through, so the widget follows the app language', () => {
    const v = bodyWidget({ ...base, intensity: {}, label: 'Carte musculaire', days: '7 j' });
    expect(v.bodyLabel).toBe('Carte musculaire');
    expect(v.bodyDays).toBe('7 j');
  });
});

describe('PINNABLE_WIDGETS', () => {
  it("offers Dart's five providers, in Dart's order", () => {
    // settings_screen.dart's Widgets section, top to bottom.
    expect(PINNABLE_WIDGETS.map((w) => w.provider)).toEqual([
      'HeatmapWidgetProvider',
      'StatsWidgetProvider',
      'BodyWidgetProvider',
      'TodayWidgetProvider',
      'WeekWidgetProvider',
    ]);
  });

  it('names a provider class that the manifest actually registers', () => {
    // A name that does not resolve fails silently at the launcher, so this
    // is the cheap guard against a typo.
    const manifest = readFileSync(
      resolve(__dirname, '../android/app/src/main/AndroidManifest.xml'),
      'utf8',
    );
    for (const w of PINNABLE_WIDGETS) {
      expect(manifest).toContain(`.${w.provider}`);
    }
  });

  it('labels each one with a string that exists', () => {
    const en = JSON.parse(
      readFileSync(resolve(__dirname, '../src/i18n/locales/en.json'), 'utf8'),
    ) as Record<string, string>;
    for (const w of PINNABLE_WIDGETS) expect(typeof en[w.key]).toBe('string');
  });
});
