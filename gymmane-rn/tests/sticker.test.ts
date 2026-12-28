/**
 * Dart parity for lib/screens/sticker_screen.dart's own numbers: the clock,
 * the swatches, the light-or-dark decision, the clamps, the top set each
 * exercise shows in layout 4, and the week the streak body draws.
 */
import {
  STICKER_LAYOUTS,
  STICKER_WIDTHS,
  clampPos,
  clampScale,
  durationClock,
  isLightSwatch,
  stickerSwatches,
  topSetLabel,
  weekTodayIndex,
  weekTrainedFlags,
} from '../src/services/sticker';
import { LoggedExercise, LoggedSession, LoggedSet, SetKind } from '../src/models/workout';
import { Units } from '../src/utils/units';
import { palettes } from '../src/theme/tokens';

const kg = new Units({ units: 'kg', stepKg: 2.5, stepLb: 5 });

describe('durationClock', () => {
  test("is Dart's m:ss below an hour", () => {
    expect(durationClock(0)).toBe('0:00');
    expect(durationClock(9)).toBe('0:09');
    expect(durationClock(65)).toBe('1:05');
    expect(durationClock(3599)).toBe('59:59');
  });

  test('h:mm:ss from an hour up', () => {
    expect(durationClock(3600)).toBe('1:00:00');
    expect(durationClock(3725)).toBe('1:02:05');
    expect(durationClock(45296)).toBe('12:34:56');
  });

  test('a negative duration reads as zero rather than backwards', () => {
    expect(durationClock(-5)).toBe('0:00');
  });
});

describe('the layouts', () => {
  test('there is one width per layout button', () => {
    expect(STICKER_WIDTHS).toHaveLength(STICKER_LAYOUTS);
    expect([...STICKER_WIDTHS]).toEqual([230, 300, 260, 280, 280, 320]);
  });
});

describe('stickerSwatches', () => {
  test("is Dart's six, in its order, starting on white", () => {
    const s = stickerSwatches(palettes.dark);
    expect(s).toHaveLength(6);
    expect(s[0]).toBe('#FFFFFF');
    expect(s[1]).toBe('#111111');
    expect(s[2]).toBe(palettes.dark.accent);
    expect(s[3]).toBe(palettes.dark.brass);
    expect(s[4]).toBe(palettes.dark.sage);
    expect(s[5]).toBe('#E8E1D7');
  });
});

describe('isLightSwatch', () => {
  test("follows Dart's computeLuminance() > 0.5", () => {
    expect(isLightSwatch('#FFFFFF')).toBe(true);
    expect(isLightSwatch('#E8E1D7')).toBe(true);
    expect(isLightSwatch('#111111')).toBe(false);
  });

  test('a mid grey is not light: 0.5 luminance is well above mid lightness', () => {
    expect(isLightSwatch('#808080')).toBe(false);
    expect(isLightSwatch('#C0C0C0')).toBe(true);
  });

  test('tolerates a missing hash and bad input', () => {
    expect(isLightSwatch('FFFFFF')).toBe(true);
    expect(isLightSwatch('rgba(0,0,0,0.5)')).toBe(false);
  });
});

describe('the clamps', () => {
  test('the sticker stays on the stage', () => {
    expect(clampPos(0.5, 0.68)).toEqual({ x: 0.5, y: 0.68 });
    expect(clampPos(-0.4, 1.9)).toEqual({ x: 0, y: 1 });
  });

  test("scale is Dart's 0.45..2.6", () => {
    expect(clampScale(1)).toBe(1);
    expect(clampScale(0.1)).toBe(0.45);
    expect(clampScale(9)).toBe(2.6);
  });
});

describe('topSetLabel', () => {
  const ex = (sets: LoggedSet[]): LoggedExercise => new LoggedExercise('EIeI8Vf', 'Bench', 'chest', sets);

  test('picks the set with the highest weight x (reps + 1)', () => {
    const e = ex([new LoggedSet(5, 100), new LoggedSet(10, 80), new LoggedSet(3, 110)]);
    // 100*6 = 600, 80*11 = 880, 110*4 = 440.
    expect(topSetLabel(e, kg)).toBe('80 kg × 10');
  });

  test('falls back to all sets when none of them counts', () => {
    const e = ex([new LoggedSet(8, 40, SetKind.warmup)]);
    expect(e.workingSets).toHaveLength(0);
    expect(topSetLabel(e, kg)).toBe('40 kg × 8');
  });

  test('a timed or distance set goes through loggedSetLabel instead', () => {
    const run = ex([new LoggedSet(0, 0, SetKind.normal, null, 1800, 5)]);
    expect(topSetLabel(run, kg)).toBe('5 km · 30:00');
  });

  test('an exercise with no sets at all shows nothing', () => {
    expect(topSetLabel(ex([]), kg)).toBe('');
  });
});

describe('the streak week', () => {
  const start = new Date(2026, 10, 23); // a Monday
  const on = (day: number): LoggedSession =>
    new LoggedSession(new Date(2026, 10, day, 18, 30), 1800, [
      new LoggedExercise('EIeI8Vf', 'Bench', 'chest', [new LoggedSet(5, 100)]),
    ]);

  test('marks the days trained, counting from the week start', () => {
    expect(weekTrainedFlags([on(23), on(26)], start)).toEqual([
      true,
      false,
      false,
      true,
      false,
      false,
      false,
    ]);
  });

  test('two sessions on one day still mark it once', () => {
    const flags = weekTrainedFlags([on(25), on(25)], start);
    expect(flags.filter(Boolean)).toHaveLength(1);
    expect(flags[2]).toBe(true);
  });

  test('sessions outside the week are ignored, in both directions', () => {
    expect(weekTrainedFlags([on(22), on(30)], start).filter(Boolean)).toHaveLength(0);
  });

  test('today is the column it falls in, and -1 when it is not in the week', () => {
    expect(weekTodayIndex(start, new Date(2026, 10, 23, 7))).toBe(0);
    expect(weekTodayIndex(start, new Date(2026, 10, 29, 23, 59))).toBe(6);
    expect(weekTodayIndex(start, new Date(2026, 10, 30))).toBe(-1);
    expect(weekTodayIndex(start, new Date(2026, 10, 22))).toBe(-1);
  });

  test('a week that crosses a DST change still has seven whole days', () => {
    // Europe's clocks go back on 25 October 2026, inside this week.
    const dst = new Date(2026, 9, 19);
    expect(weekTrainedFlags([new LoggedSession(new Date(2026, 9, 25, 12), 60, [])], dst)[6]).toBe(
      true,
    );
    expect(weekTodayIndex(dst, new Date(2026, 9, 25, 12))).toBe(6);
  });
});
