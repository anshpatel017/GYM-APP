import { loadGymData } from '../src/persistence/gymData';
import { daysInMonth, monthCells, monthLead, noteKindsOn, notesInMonth, notesOn } from '../src/stats/noteCalendar';
import { heatColor, heatLevelColor, idleMuscle, isDarkPalette, lerpColor, recoveryColor } from '../src/theme/heat';
import { themeFor } from '../src/theme/tokens';
import { kRadarAxes, muscleSetsBetween, radarLaggards, radarSets } from '../src/stats/muscleSets';
import { LoggedExercise, LoggedSession, LoggedSet, SetKind } from '../src/models/workout';

const dark = themeFor('dark');
const light = themeFor('light');

describe('heat colours', () => {
  test('lerpColor interpolates channel-wise', () => {
    expect(lerpColor('#000000', '#ffffff', 0)).toBe('#000000');
    expect(lerpColor('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(lerpColor('#000000', '#ffffff', 0.5)).toBe('#808080');
  });

  test('palette darkness is detected from bg', () => {
    expect(isDarkPalette(dark)).toBe(true);
    expect(isDarkPalette(light)).toBe(false);
  });

  test('level 0 is the idle muscle colour; levels pick the ramp', () => {
    expect(heatLevelColor(dark, 0)).toBe(idleMuscle(dark));
    expect(heatLevelColor(dark, 1, 'ember')).toBe('#7A4028');
    expect(heatLevelColor(dark, 4, 'ember')).toBe('#FFC168');
    expect(heatLevelColor(light, 1, 'ember')).toBe('#D9B48A');
    expect(heatLevelColor(dark, 1, 'green')).toBe('#1B4B2C');
    // out-of-range levels clamp into the ramp
    expect(heatLevelColor(dark, 99, 'ember')).toBe('#FFC168');
  });

  test('heatColor maps intensity through heatLevel thresholds', () => {
    expect(heatColor(dark, 0)).toBe(idleMuscle(dark)); // level 0
    expect(heatColor(dark, 0.1, 'ember')).toBe('#7A4028'); // level 1 (<0.25)
    expect(heatColor(dark, 0.3, 'ember')).toBe('#B4632C'); // level 2 (<0.5)
    expect(heatColor(dark, 0.6, 'ember')).toBe('#E38B3A'); // level 3 (<0.75)
    expect(heatColor(dark, 1, 'ember')).toBe('#FFC168'); // level 4
  });

  test('recoveryColor runs danger → warn → fresh', () => {
    expect(recoveryColor(dark, 0)).toBe(dark.danger.toLowerCase());
    expect(recoveryColor(dark, 0.5)).toBe(dark.warn.toLowerCase());
    expect(recoveryColor(dark, 1)).toBe(lerpColor(idleMuscle(dark), dark.sage, 0.62));
  });
});

describe('muscle sets for the radar', () => {
  const mk = (daysAgo: number, exId: string, primary: string, sets: number): LoggedSession => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return new LoggedSession(d, 600, [
      new LoggedExercise(exId, 'X', primary, Array.from({ length: sets }, () => new LoggedSet(10, 50))),
    ]);
  };

  test('primary counts 1 per working set, secondary 0.5', () => {
    // EIeI8Vf = Barbell Bench Press (primary chest, secondary includes triceps/shoulders)
    const out = muscleSetsBetween([mk(1, 'EIeI8Vf', 'chest', 4)], new Date(Date.now() - 7 * 864e5), new Date());
    expect(out['chest']).toBe(4);
    // every secondary muscle of that exercise gets half credit
    for (const v of Object.entries(out).filter(([k]) => k !== 'chest')) expect(v[1]).toBe(2);
  });

  test('warm-up sets do not count', () => {
    const d = new Date();
    const s = new LoggedSession(d, 600, [
      new LoggedExercise('EIeI8Vf', 'X', 'chest', [new LoggedSet(10, 50, SetKind.warmup)]),
    ]);
    expect(muscleSetsBetween([s], new Date(Date.now() - 864e5), new Date())['chest']).toBeUndefined();
  });

  test('sessions outside the window are excluded', () => {
    const out = muscleSetsBetween([mk(90, 'EIeI8Vf', 'chest', 3)], new Date(Date.now() - 7 * 864e5), new Date());
    expect(out['chest']).toBeUndefined();
  });

  test('radarSets covers all 12 axes and merges obliques/lowerback', () => {
    const out = radarSets([mk(2, 'EIeI8Vf', 'chest', 2)]);
    expect(Object.keys(out).sort()).toEqual([...kRadarAxes].sort());
    expect(out['chest']).toBe(2);
  });
});

describe('radar laggards', () => {
  const sets = (over: Record<string, number>): Record<string, number> =>
    Object.fromEntries(kRadarAxes.map((id) => [id, over[id] ?? 0]));

  test('nothing logged means no laggards to name', () => {
    expect(radarLaggards(sets({}))).toEqual([]);
  });

  test('only muscles under half the busiest count, lowest first, capped at three', () => {
    const r = radarLaggards(sets({ chest: 20, shoulders: 12, back: 9, biceps: 4, triceps: 2, quads: 1 }));
    // 20 is top, so the cut is 10: back(9), biceps(4), triceps(2), quads(1) and
    // the eight zeros all qualify — the three lowest come back.
    expect(r).toHaveLength(3);
    for (const id of r) expect(sets({ chest: 20, shoulders: 12, back: 9, biceps: 4, triceps: 2, quads: 1 })[id]!).toBeLessThan(10);
    expect(r).not.toContain('chest');
    expect(r).not.toContain('shoulders');
  });

  test('an even spread leaves nobody behind', () => {
    const even = Object.fromEntries(kRadarAxes.map((id) => [id, 10]));
    expect(radarLaggards(even)).toEqual([]);
  });

  test('exactly half the top is not behind — Dart uses a strict <', () => {
    const half = sets({ chest: 10, shoulders: 5 });
    expect(radarLaggards(half)).not.toContain('shoulders');
  });
});

describe('the journal month grid', () => {
  test('daysInMonth handles the short ones and leap years', () => {
    expect(daysInMonth(2026, 1)).toBe(31);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2024, 2)).toBe(29); // leap
    expect(daysInMonth(2026, 11)).toBe(30);
  });

  test('the lead-in follows the week-start setting', () => {
    // 1 Nov 2026 is a Sunday (Dart weekday 7).
    expect(monthLead(2026, 11, 1)).toBe(6); // week starts Monday
    expect(monthLead(2026, 11, 7)).toBe(0); // week starts Sunday
  });

  test('cells are a whole number of rows, blanks first then the days', () => {
    const cells = monthCells(2026, 11, 1);
    expect(cells.length % 7).toBe(0);
    expect(cells.slice(0, 6).every((v) => v === null)).toBe(true);
    expect(cells[6]).toBe(1);
    expect(cells.filter((v) => v !== null)).toHaveLength(30);
    // nothing after the last day
    expect(cells[cells.indexOf(30) + 1] ?? null).toBeNull();
  });

  test('notesOn and noteKindsOn pick out one day, kinds de-duplicated', () => {
    const notes = loadGymData({
      notes: [
        { id: 'a', d: '2026-11-10T09:00:00.000', k: 0, t: 'one' },
        { id: 'b', d: '2026-11-10T18:00:00.000', k: 0, t: 'two' },
        { id: 'c', d: '2026-11-10T20:00:00.000', k: 3, t: 'three' },
        { id: 'd', d: '2026-11-11T09:00:00.000', k: 1, t: 'other day' },
      ],
    }).collections.notes;
    const day = new Date(2026, 10, 10);
    expect(notesOn(notes, day)).toHaveLength(3);
    expect(noteKindsOn(notes, day)).toEqual([0, 3]);
    expect(notesInMonth(notes, 2026, 11)).toBe(4);
    expect(notesInMonth(notes, 2026, 10)).toBe(0);
  });
});
