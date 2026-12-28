import { isDark, loadSettings, saveSettings } from '../src/persistence/settings';
import { loadGymData, saveGymData } from '../src/persistence/gymData';
import type { Json } from '../src/models/json';

describe('settings defaults', () => {
  const s = loadSettings({});
  test('empty document gives the documented defaults', () => {
    expect(s.themePref).toBe('dark');
    expect(s.units).toBe('kg');
    expect(s.restSeconds).toBe(90);
    expect(s.weekStartDay).toBe(1);
    expect(s.stepKg).toBe(2.5);
    expect(s.stepLb).toBe(5);
    expect(s.bgDim).toBe(0.55);
    expect(s.gamification).toBe(true);
    expect(s.effortScale).toBe('rpe');
    expect(s.photoIntervalDays).toBe(30);
    expect(s.onboarded).toBe(false);
  });
});

describe('theme + clamps', () => {
  test('themeFrom precedence', () => {
    expect(loadSettings({ theme: 'amoled' }).themePref).toBe('amoled');
    expect(loadSettings({ dark: false }).themePref).toBe('light');
    expect(loadSettings({ dark: true }).themePref).toBe('dark');
  });
  test('isDark', () => {
    expect(isDark('amoled')).toBe(true);
    expect(isDark('light')).toBe(false);
    expect(isDark('system', true)).toBe(true);
    expect(isDark('system', false)).toBe(false);
  });
  test('weekStart / step allow-lists', () => {
    expect(loadSettings({ weekStart: 3 }).weekStartDay).toBe(1); // not allowed
    expect(loadSettings({ weekStart: 6 }).weekStartDay).toBe(6);
    expect(loadSettings({ stepKg: 3 }).stepKg).toBe(2.5); // not allowed
    expect(loadSettings({ stepKg: 1.25 }).stepKg).toBe(1.25);
  });
  test('per-exercise rest clamps to 0 or [15,600]', () => {
    const r = loadSettings({ exRest: { a: 5, b: 700, c: 0, d: 120 } }).exerciseRest;
    expect(r).toEqual({ a: 15, b: 600, c: 0, d: 120 });
  });
  test('modeOverride drops invalid modes; planExtras drops the day main routine', () => {
    expect(loadSettings({ exMode: { a: 'cardio', b: 'nope' } }).modeOverride).toEqual({ a: 'cardio' });
    const s = loadSettings({ weeklyPlan: { '1': 'r1' }, planExtras: { '1': ['r1', 'r2'] } });
    expect(s.planExtras).toEqual({ 1: ['r2'] });
  });
});

describe('round-trip stability', () => {
  const doc: Json = {
    theme: 'amoled', units: 'lb', rest: 120, weekStart: 7, stepKg: 1.25, stepLb: 10,
    gamify: false, effort: 'rir', photoEvery: 14, onboarded: true, place: 'home',
    favorites: { EIeI8Vf: true }, checkins: ['2026-10-01'],
    weeklyPlan: { '1': 'r1', '3': 'r2' }, planExtras: { '1': ['r3'] },
    goals: { EIeI8Vf: { t: 100, d: Date.UTC(2026, 11, 31) } },
    barKg: { EIeI8Vf: 20 }, marks: { EIeI8Vf: { '0': 1200, '1': 3400 } },
    exMode: { running: 'cardio' }, exSecondary: { EIeI8Vf: ['shoulders'] },
    exRest: { EIeI8Vf: 120 }, progress: { EIeI8Vf: 2.5 }, media: { EIeI8Vf: 'bench.mp4' },
    awards: { firstWorkout: '2026-10-20T19:00:00.000' }, awardsSeen: ['firstWorkout'],
    warmup: ['EIeI8Vf'], repsOnly: ['plank'], repsOnlyOff: [],
    noSuggest: ['x'], archived: ['y'], levelStay: ['z'],
    levelSeen: { EIeI8Vf: 5 }, levelShown: { EIeI8Vf: [1, 2] },
  };

  test('loadSettings(saveSettings(loadSettings(doc))) is stable', () => {
    const s0 = loadSettings(doc);
    const s1 = loadSettings(saveSettings({}, s0));
    expect(s1).toEqual(s0);
  });
});

describe('full gym data round-trip (collections + settings)', () => {
  const doc: Json = {
    theme: 'dark', units: 'kg', rest: 90,
    profile: { name: 'Pat', sex: 'male', age: 28, h: 175, w: 75, act: 1.55, goal: 4, badge: 'blue' },
    sessions: [{ d: '2026-10-20T18:30:00.000', dur: 3600, ex: [{ id: 'EIeI8Vf', n: 'Barbell Bench Press', p: 'chest', s: [{ r: 5, w: 60 }] }] }],
    bodyweight: [], routines: [], notes: [], places: [], measures: [], shots: [], custom: [],
    moments: [{ f: 'gym.jpg', d: '2026-10-01T00:00:00.000' }], // not owned -> must pass through
  };

  test('moments pass through and the typed halves reload identically', () => {
    const data = loadGymData(doc);
    const out = saveGymData(doc, data);
    expect(out['moments']).toEqual(doc['moments']);
    expect(loadGymData(out)).toEqual(data);
  });
});
