import { loadGymData } from '../src/persistence/gymData';
import { plateHint, barFor, defaultBar, plateSteps } from '../src/stats/plateHint';
import { lastSummaryFor, nextTarget, nextTargetLabel } from '../src/stats/lastTime';
import type { Json } from '../src/models/json';
import {
  volume30dKg,
  latestBodyweight,
  bodyweightSeries,
  trackedExercises,
  bestLift,
  oneRmSeries,
  profileHandle,
  trainedSpan,
  daySummary,
} from '../src/stats/stats';
import { muscleHeatOver, muscleTargetFor } from '../src/stats/muscleSets';
import { muscleFamily, familyOnWeekday, suggestedFocus } from '../src/stats/focus';
import { goalBest, goalDaysLeft, goalKind, goalProgress } from '../src/stats/goals';
import { PrKind } from '../src/models/workout';
import { store } from '../src/state/store';
import { MemoryBlobStorage } from '../src/platform/storage';
import { saveGymData } from '../src/persistence/gymData';

describe('plate hint', () => {
  test('kg: 100 kg on a 20 kg bar loads greedily, heaviest plate first', () => {
    const data = loadGymData({});
    expect(defaultBar(data)).toBe(20);
    // per side 40 -> 25 + 15, matching Dart's greedy walk down [25,20,15,10,5,2.5,1.25]
    expect(plateHint(data, 'Barbell', 100)).toBe('25 · 15');
  });

  test('a repeated plate is written as "weight×count"', () => {
    const data = loadGymData({});
    // per side 50 -> 25×2
    expect(plateHint(data, 'Barbell', 120)).toBe('25×2');
    // per side 32.5 -> 25 + 5 + 2.5
    expect(plateHint(data, 'Barbell', 85)).toBe('25 · 5 · 2.5');
  });

  test('nothing to load at or below the bar', () => {
    const data = loadGymData({});
    expect(plateHint(data, 'Barbell', 20)).toBeNull();
    expect(plateHint(data, 'Barbell', 15)).toBeNull();
  });

  test('non-barbell work has no hint unless the exercise has its own bar', () => {
    const data = loadGymData({});
    expect(plateHint(data, 'Dumbbell', 100, 'EIeI8Vf')).toBeNull();
    const withBar = loadGymData({ barKg: { EIeI8Vf: 10 } });
    expect(barFor(withBar, 'EIeI8Vf', 'Dumbbell')).toBe(10);
    expect(plateHint(withBar, 'Dumbbell', 50, 'EIeI8Vf')).toBe('20');
  });

  test('lb users get the 45 lb bar and imperial plates', () => {
    const data = loadGymData({ units: 'lb' });
    expect(defaultBar(data)).toBe(45);
    expect(plateSteps(data)).toEqual([45, 35, 25, 10, 5, 2.5]);
  });
});

describe('last time / next target', () => {
  const session = (reps: number[], weight: number): Json => ({
    d: '2026-11-01T10:00:00.000',
    ex: [{ id: 'EIeI8Vf', n: 'Barbell Bench Press', p: 'chest', s: reps.map((r) => ({ r, w: weight })) }],
  });

  test('no history → no summary and no target', () => {
    const data = loadGymData({});
    expect(lastSummaryFor(data, 'EIeI8Vf')).toBeNull();
    expect(nextTarget(data, 'EIeI8Vf')).toBeNull();
  });

  test('summary joins each logged set', () => {
    const data = loadGymData({ sessions: [session([8, 8, 6], 60)] });
    expect(lastSummaryFor(data, 'EIeI8Vf')).toBe('60×8 · 60×8 · 60×6');
  });

  test('every set at target reps → step up; a missed rep → hold', () => {
    const hit = loadGymData({ sessions: [session([8, 8, 8], 60)] });
    const up = nextTarget(hit, 'EIeI8Vf')!;
    expect(up.up).toBe(true);
    expect(up.weightKg).toBe(62.5); // +1 weight step
    expect(up.reps).toBe(8);
    expect(nextTargetLabel(hit, 'EIeI8Vf', 'REPS')).toBe('62.5 kg × 8');

    const missed = loadGymData({ sessions: [session([8, 8, 6], 60)] });
    const hold = nextTarget(missed, 'EIeI8Vf')!;
    expect(hold.up).toBe(false);
    expect(hold.weightKg).toBe(60);
  });

  test('warm-up sets are ignored when judging the target', () => {
    const data = loadGymData({
      sessions: [
        {
          d: '2026-11-01T10:00:00.000',
          ex: [
            {
              id: 'EIeI8Vf',
              n: 'Barbell Bench Press',
              p: 'chest',
              s: [{ r: 2, w: 20, k: 1 }, { r: 8, w: 60 }, { r: 8, w: 60 }],
            },
          ],
        },
      ],
    });
    const t = nextTarget(data, 'EIeI8Vf')!;
    expect(t.up).toBe(true);
    expect(t.weightKg).toBe(62.5);
  });
});

describe('progress helpers', () => {
  const session = (iso: string, reps: number, weight: number): Json => ({
    d: iso,
    dur: 1800,
    ex: [{ id: 'EIeI8Vf', n: 'Barbell Bench Press', p: 'chest', s: [{ r: reps, w: weight }] }],
  });

  test('volume30dKg counts only the last 30 days', () => {
    const now = new Date(2026, 10, 30);
    const data = loadGymData({
      sessions: [
        session('2026-11-20T10:00:00.000', 10, 50), // inside
        session('2026-11-02T10:00:00.000', 10, 50), // inside (day 29)
        session('2026-09-01T10:00:00.000', 10, 50), // outside
      ],
    });
    expect(volume30dKg(data.collections.sessions, now)).toBe(1000);
  });

  test('muscleHeatOver scales sets against the 12-a-week target', () => {
    const now = new Date(2026, 10, 30);
    // 6 working sets on chest in the last 7 days; target is 12 → 0.5
    const sets = Array.from({ length: 6 }, () => ({ r: 8, w: 60 }));
    const data = loadGymData({
      sessions: [
        { d: '2026-11-28T10:00:00.000', dur: 1800, ex: [{ id: 'EIeI8Vf', n: 'x', p: 'chest', s: sets }] },
      ],
    });
    const heat = muscleHeatOver(data.collections.sessions, 7, now);
    expect(heat['chest']).toBeCloseTo(0.5, 5);
    expect(muscleTargetFor(7)).toBe(12);
    expect(muscleTargetFor(30)).toBeCloseTo(51.43, 1);
  });

  test('heat never exceeds 1 however much you train', () => {
    const now = new Date(2026, 10, 30);
    const sets = Array.from({ length: 40 }, () => ({ r: 8, w: 60 }));
    const data = loadGymData({
      sessions: [
        { d: '2026-11-29T10:00:00.000', dur: 1800, ex: [{ id: 'EIeI8Vf', n: 'x', p: 'chest', s: sets }] },
      ],
    });
    expect(muscleHeatOver(data.collections.sessions, 7, now)['chest']).toBe(1);
  });

  test('latestBodyweight picks the newest entry and the series runs oldest-first', () => {
    const data = loadGymData({
      bodyweight: [
        { d: '2026-11-01T08:00:00.000', kg: 80 },
        { d: '2026-11-20T08:00:00.000', kg: 78.5 },
        { d: '2026-11-10T08:00:00.000', kg: 79 },
      ],
    });
    expect(latestBodyweight(data.collections.bodyweight)?.kg).toBe(78.5);
    expect(bodyweightSeries(data.collections.bodyweight)).toEqual([80, 79, 78.5]);
  });

  test('no bodyweight entries → null and an empty series', () => {
    const data = loadGymData({});
    expect(latestBodyweight(data.collections.bodyweight)).toBeNull();
    expect(bodyweightSeries(data.collections.bodyweight)).toEqual([]);
  });
});

describe('strength curve', () => {
  const day = (iso: string, weight: number, reps: number): Json => ({
    d: iso,
    dur: 1800,
    ex: [{ id: 'EIeI8Vf', n: 'Barbell Bench Press', p: 'chest', s: [{ r: reps, w: weight }] }],
  });

  test('an exercise needs two weighted days to be tracked', () => {
    const one = loadGymData({ sessions: [day('2026-11-01T10:00:00.000', 60, 8)] });
    expect(trackedExercises(one.collections.sessions)).toEqual([]);

    const two = loadGymData({
      sessions: [day('2026-11-01T10:00:00.000', 60, 8), day('2026-11-08T10:00:00.000', 65, 8)],
    });
    const t = trackedExercises(two.collections.sessions);
    expect(t).toHaveLength(1);
    expect(t[0]!.id).toBe('EIeI8Vf');
    expect(t[0]!.sessions).toBe(2);
  });

  test('bodyweight-only work is never tracked', () => {
    const data = loadGymData({
      sessions: [day('2026-11-01T10:00:00.000', 0, 10), day('2026-11-08T10:00:00.000', 0, 12)],
    });
    expect(trackedExercises(data.collections.sessions)).toEqual([]);
  });

  test('the e1RM series runs oldest-first and rounds to 0.1', () => {
    const data = loadGymData({
      sessions: [
        day('2026-11-15T10:00:00.000', 70, 5),
        day('2026-11-01T10:00:00.000', 60, 8),
        day('2026-11-08T10:00:00.000', 65, 6),
      ],
    });
    const series = oneRmSeries(data.collections.sessions, 'EIeI8Vf');
    expect(series).toHaveLength(3);
    // oldest first, and rising with the load
    expect(series[0]!).toBeLessThan(series[1]!);
    expect(series[1]!).toBeLessThan(series[2]!);
    for (const v of series) expect(Math.round(v * 10) / 10).toBe(v);
  });

  test('the series is capped at the last 24 sessions', () => {
    const sessions: Json[] = [];
    for (let i = 0; i < 30; i++) {
      sessions.push(day(`2026-10-${String(i + 1).padStart(2, '0')}T10:00:00.000`, 50 + i, 5));
    }
    const data = loadGymData({ sessions });
    expect(oneRmSeries(data.collections.sessions, 'EIeI8Vf')).toHaveLength(24);
  });

  test('bestLift takes the whole history, not just the charted window', () => {
    expect(bestLift(loadGymData({}).collections.sessions, 'EIeI8Vf')).toBe(0);

    // The heaviest day sits outside the chart's last-24 window, so a bestLift
    // built on oneRmSeries would miss it.
    const sessions: Json[] = [day('2026-09-01T10:00:00.000', 200, 1)];
    for (let i = 0; i < 30; i++) {
      sessions.push(day(`2026-10-${String(i + 1).padStart(2, '0')}T10:00:00.000`, 50, 5));
    }
    const data = loadGymData({ sessions });
    const best = bestLift(data.collections.sessions, 'EIeI8Vf');
    expect(best).toBe(206.7); // Epley on a single: 200 × (1 + 1/30)
    expect(best).toBeGreaterThan(Math.max(...oneRmSeries(data.collections.sessions, 'EIeI8Vf')));
  });
});

describe('suggested focus', () => {
  const sess = (iso: string, primary: string, weight: number): Json => ({
    d: iso,
    dur: 1800,
    ex: [{ id: 'EIeI8Vf', n: 'x', p: primary, s: [{ r: 8, w: weight }] }],
  });

  test('muscleFamily groups the way Dart does', () => {
    expect(muscleFamily('chest')).toBe('push');
    expect(muscleFamily('triceps')).toBe('push');
    expect(muscleFamily('back')).toBe('pull');
    expect(muscleFamily('forearm')).toBe('pull');
    expect(muscleFamily('quads')).toBe('legs');
    expect(muscleFamily('abdomen')).toBe('core');
  });

  test('with no history it picks by weekday', () => {
    const data = loadGymData({});
    const focus = suggestedFocus(data, new Date(2026, 10, 16)); // Monday
    expect(['pushDay', 'pullDay', 'legDay']).toContain(focus.titleKey);
    expect(focus.muscles.length).toBeGreaterThan(0);
  });

  test('after a push session it rotates to pull', () => {
    const data = loadGymData({ sessions: [sess('2026-11-15T10:00:00.000', 'chest', 60)] });
    const focus = suggestedFocus(data, new Date(2026, 10, 16));
    expect(focus.titleKey).toBe('pullDay');
    expect(focus.muscles).toEqual(['back', 'biceps', 'trapezius']);
  });

  test('after pull it rotates to legs, and legs wraps back to push', () => {
    const pull = loadGymData({ sessions: [sess('2026-11-15T10:00:00.000', 'back', 60)] });
    expect(suggestedFocus(pull, new Date(2026, 10, 16)).titleKey).toBe('legDay');

    const legs = loadGymData({ sessions: [sess('2026-11-15T10:00:00.000', 'quads', 60)] });
    expect(suggestedFocus(legs, new Date(2026, 10, 16)).titleKey).toBe('pushDay');
  });

  test('familyOnWeekday needs two sessions on that day before it speaks up', () => {
    const one = loadGymData({ sessions: [sess('2026-11-09T10:00:00.000', 'chest', 60)] });
    expect(familyOnWeekday(one.collections.sessions, 1, new Date(2026, 10, 16))).toBeNull();

    const two = loadGymData({
      sessions: [sess('2026-11-09T10:00:00.000', 'chest', 60), sess('2026-11-02T10:00:00.000', 'chest', 60)],
    });
    expect(familyOnWeekday(two.collections.sessions, 1, new Date(2026, 10, 16))).toBe('push');
  });

  test('a habit shows as the habit line rather than the muscle list', () => {
    const data = loadGymData({
      sessions: [sess('2026-11-09T10:00:00.000', 'quads', 60), sess('2026-11-02T10:00:00.000', 'quads', 60)],
    });
    const focus = suggestedFocus(data, new Date(2026, 10, 16)); // a Monday
    expect(focus.titleKey).toBe('legDay');
    expect(focus.habit).toBe(true);
    expect(focus.subtitleKey).toBeNull();
  });

  test('the habit is skipped when you just trained it', () => {
    const data = loadGymData({
      sessions: [
        sess('2026-11-09T10:00:00.000', 'quads', 60),
        sess('2026-11-02T10:00:00.000', 'quads', 60),
        sess('2026-11-15T10:00:00.000', 'quads', 60), // yesterday
      ],
    });
    const focus = suggestedFocus(data, new Date(2026, 10, 16));
    expect(focus.habit).toBe(false);
    expect(focus.titleKey).toBe('pushDay'); // rotates on from legs instead
  });
});

describe('share card data', () => {
  test('profileHandle prefers the stored handle', () => {
    const data = loadGymData({ profile: { name: 'Nick Darji', handle: 'liftsalot' } });
    expect(profileHandle(data)).toBe('liftsalot');
  });

  test('without one it slugs the name, and falls back when there is nothing left', () => {
    expect(profileHandle(loadGymData({ profile: { name: 'Nick Darji' } }))).toBe('nickdarji');
    expect(profileHandle(loadGymData({ profile: { name: '!!! ???' } }))).toBe('gymmane');
    expect(profileHandle(loadGymData({}))).not.toBe('');
  });

  test('trainedSpan reads in hours under two days and in days beyond', () => {
    const hours = (n: number): Json => ({
      d: '2026-11-10T10:00:00.000',
      dur: n * 3600,
      ex: [{ id: 'EIeI8Vf', n: 'x', p: 'chest', s: [{ r: 8, w: 60 }] }],
    });
    expect(trainedSpan(loadGymData({ sessions: [hours(5)] }).collections.sessions)).toEqual(['5', 'h']);
    expect(trainedSpan(loadGymData({ sessions: [hours(47)] }).collections.sessions)).toEqual(['47', 'h']);
    expect(trainedSpan(loadGymData({ sessions: [hours(48)] }).collections.sessions)).toEqual(['2', 'd']);
    expect(trainedSpan(loadGymData({ sessions: [hours(100)] }).collections.sessions)).toEqual(['4', 'd']);
  });

  test('no sessions means zero hours, not a crash', () => {
    expect(trainedSpan(loadGymData({}).collections.sessions)).toEqual(['0', 'h']);
  });
});

describe('exercise goals', () => {
  const withBench = (weight: number, reps: number): Json => ({
    d: '2026-11-10T10:00:00.000',
    dur: 1800,
    ex: [{ id: 'EIeI8Vf', n: 'Barbell Bench Press', p: 'chest', s: [{ r: reps, w: weight }] }],
  });

  test('goalKind follows the exercise’s own record kind', () => {
    const weighted = loadGymData({ sessions: [withBench(60, 8)] });
    expect(goalKind(weighted, 'EIeI8Vf')).toBe(PrKind.weight);
  });

  test('with no history at all it still picks a kind', () => {
    const empty = loadGymData({});
    expect([PrKind.weight, PrKind.reps]).toContain(goalKind(empty, 'EIeI8Vf'));
    expect(goalBest(empty, 'EIeI8Vf')).toBe(0);
  });

  test('progress is the best against the target, clamped at 1', () => {
    const d = loadGymData({
      sessions: [withBench(60, 8)],
      goals: { EIeI8Vf: { t: 80 } },
    });
    expect(goalBest(d, 'EIeI8Vf')).toBe(60);
    expect(goalProgress(d, 'EIeI8Vf')).toBeCloseTo(0.75, 5);

    const beyond = loadGymData({ sessions: [withBench(100, 8)], goals: { EIeI8Vf: { t: 80 } } });
    expect(goalProgress(beyond, 'EIeI8Vf')).toBe(1);
  });

  test('no goal, or a nonsense target, is zero progress rather than a divide by zero', () => {
    expect(goalProgress(loadGymData({ sessions: [withBench(60, 8)] }), 'EIeI8Vf')).toBe(0);
    const zero = loadGymData({ sessions: [withBench(60, 8)], goals: { EIeI8Vf: { t: 0 } } });
    expect(goalProgress(zero, 'EIeI8Vf')).toBe(0);
  });

  test('goalDaysLeft counts whole days and goes negative once past', () => {
    const now = new Date(2026, 10, 13);
    expect(goalDaysLeft(new Date(2026, 10, 13), now)).toBe(0);
    expect(goalDaysLeft(new Date(2026, 10, 14), now)).toBe(1);
    expect(goalDaysLeft(new Date(2026, 10, 20), now)).toBe(7);
    expect(goalDaysLeft(new Date(2026, 10, 10), now)).toBe(-3);
  });

  test('a goal survives a save/load round trip, due date included', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    store.getState().setExerciseGoal('EIeI8Vf', 100, new Date(2026, 11, 25, 13, 45));
    const doc = saveGymData(store.getState().rawDoc, store.getState().data!);
    const back = loadGymData(doc);
    const g = back.settings.exerciseGoals['EIeI8Vf']!;
    expect(g.target).toBe(100);
    // stored at day resolution, so the time of day is dropped
    expect(g.due?.getHours()).toBe(0);
    expect(g.due?.getDate()).toBe(25);
  });

  test('clearing removes it, and a non-positive target is refused', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    store.getState().setExerciseGoal('EIeI8Vf', 0, null);
    expect(store.getState().data!.settings.exerciseGoals['EIeI8Vf']).toBeUndefined();

    store.getState().setExerciseGoal('EIeI8Vf', 100, null);
    expect(store.getState().data!.settings.exerciseGoals['EIeI8Vf']).toBeDefined();
    store.getState().clearExerciseGoal('EIeI8Vf');
    expect(store.getState().data!.settings.exerciseGoals['EIeI8Vf']).toBeUndefined();
  });
});

describe('day summary', () => {
  const day = (iso: string, name: string, sets: number, weight: number): Json => ({
    d: iso,
    dur: 1800,
    ex: [
      {
        id: 'EIeI8Vf',
        n: name,
        p: 'chest',
        s: Array.from({ length: sets }, () => ({ r: 8, w: weight })),
      },
    ],
  });

  test('a day with nothing logged returns null', () => {
    const d = loadGymData({ sessions: [day('2026-11-10T10:00:00.000', 'Bench', 3, 60)] });
    expect(daySummary(d.collections.sessions, new Date(2026, 10, 11))).toBeNull();
  });

  test('two sessions on one day are added together', () => {
    const d = loadGymData({
      sessions: [
        day('2026-11-10T08:00:00.000', 'Bench', 3, 60),
        day('2026-11-10T18:00:00.000', 'Bench', 2, 60),
      ],
    });
    const s = daySummary(d.collections.sessions, new Date(2026, 10, 10))!;
    expect(s.sets).toBe(5);
    expect(s.durationSec).toBe(3600);
    expect(s.volume).toBe(5 * 8 * 60);
    // the same exercise is named once
    expect(s.names).toEqual(['Bench']);
    expect(s.exercises).toBe(1);
  });

  test('the time of day does not matter, only the date', () => {
    const d = loadGymData({ sessions: [day('2026-11-10T23:30:00.000', 'Bench', 1, 60)] });
    expect(daySummary(d.collections.sessions, new Date(2026, 10, 10, 0, 1))).not.toBeNull();
  });

  test('names go through the localiser it is given', () => {
    const d = loadGymData({ sessions: [day('2026-11-10T10:00:00.000', 'Bench', 1, 60)] });
    const s = daySummary(d.collections.sessions, new Date(2026, 10, 10), () => 'Banco')!;
    expect(s.names).toEqual(['Banco']);
  });
});
