import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { kindPicks, kindPool, reviewExercises } from '../src/catalog/library';
import { kWarmupIds } from '../src/catalog/exercises';

/**
 * Dart's train slice in workout_state.dart. RN kept the muscles and the
 * picks in the Train screen's own React state, so nothing outside the screen
 * could seed them - which is why the Warm-up and Cardio cards, which do
 * exactly that, had no counterpart.
 */
beforeEach(() => {
  store.setState({
    route: 'home',
    routeStack: [],
    data: loadGymData({}),
    rawDoc: {},
    trainStep: 'select',
    trainKind: null,
    selectedMuscles: [],
    sessionPicks: [],
    pickSeed: [],
  });
});

describe('step 1', () => {
  test('toggleMuscle adds then removes, keeping tap order', () => {
    store.getState().toggleMuscle('chest');
    store.getState().toggleMuscle('triceps');
    expect(store.getState().selectedMuscles).toEqual(['chest', 'triceps']);
    store.getState().toggleMuscle('chest');
    expect(store.getState().selectedMuscles).toEqual(['triceps']);
  });

  test('trainContinue does nothing with no muscle picked', () => {
    store.getState().trainContinue();
    expect(store.getState().trainStep).toBe('select');
    expect(store.getState().sessionPicks).toEqual([]);
  });

  test('trainContinue seeds the picks and moves to step 2', () => {
    store.getState().toggleMuscle('chest');
    store.getState().trainContinue();
    expect(store.getState().trainStep).toBe('review');
    expect(store.getState().sessionPicks.length).toBeGreaterThan(0);
    expect(store.getState().pickSeed).toEqual(store.getState().sessionPicks);
    expect(store.getState().trainKind).toBeNull();
  });

  test('startWorkout can open with muscles already ticked', () => {
    store.getState().startWorkout(['back', 'biceps']);
    expect(store.getState().trainStep).toBe('select');
    expect(store.getState().selectedMuscles).toEqual(['back', 'biceps']);
  });

  test('startFocusWorkout opens step 1 on the suggested muscles', () => {
    store.getState().startFocusWorkout();
    expect(store.getState().trainStep).toBe('select');
    expect(store.getState().selectedMuscles.length).toBeGreaterThan(0);
  });
});

describe('the warm-up and cardio cards', () => {
  test('a warm-up pool is the catalog list, and it picks six', () => {
    const data = store.getState().data!;
    const pool = kindPool(data, 'warmup');
    expect(pool.length).toBeGreaterThan(6);
    for (const e of pool) expect(kWarmupIds).toContain(e.id);
    expect(kindPicks(data, 'warmup')).toHaveLength(6);
  });

  test('cardio picks nothing until you have done some', () => {
    const data = store.getState().data!;
    expect(kindPool(data, 'cardio').length).toBeGreaterThan(0);
    // Dart takes the first cardio exercise you have a history for; on a
    // fresh install there is none, so the picks open empty.
    expect(kindPicks(data, 'cardio')).toEqual([]);
  });

  test('startKindWorkout jumps straight to step 2 with the kind set', () => {
    store.getState().startKindWorkout('warmup');
    expect(store.getState().trainStep).toBe('review');
    expect(store.getState().trainKind).toBe('warmup');
    expect(store.getState().sessionPicks).toHaveLength(6);
    expect(store.getState().pickSeed).toEqual(store.getState().sessionPicks);
  });

  test('trainBack clears the kind', () => {
    store.getState().startKindWorkout('cardio');
    store.getState().trainBack();
    expect(store.getState().trainStep).toBe('select');
    expect(store.getState().trainKind).toBeNull();
  });
});

describe('step 2 picks', () => {
  test('togglePick and isPicked', () => {
    store.getState().togglePick('EIeI8Vf');
    expect(store.getState().isPicked('EIeI8Vf')).toBe(true);
    store.getState().togglePick('EIeI8Vf');
    expect(store.getState().isPicked('EIeI8Vf')).toBe(false);
  });

  test('the reset button clears, then puts the suggestions back', () => {
    store.getState().toggleMuscle('chest');
    store.getState().trainContinue();
    const seeded = [...store.getState().sessionPicks];
    expect(seeded.length).toBeGreaterThan(0);

    store.getState().toggleResetPicks();
    expect(store.getState().sessionPicks).toEqual([]);

    store.getState().toggleResetPicks();
    expect(store.getState().sessionPicks).toEqual(seeded);
  });

  test('reviewExercises puts the seeded picks first', () => {
    store.getState().toggleMuscle('chest');
    store.getState().trainContinue();
    const { data, trainKind, selectedMuscles, sessionPicks, pickSeed } = store.getState();
    const list = reviewExercises(data!, trainKind, selectedMuscles, sessionPicks, pickSeed);
    const firstFew = list.slice(0, pickSeed.length).map((e) => e.id);
    expect([...firstFew].sort()).toEqual([...pickSeed].sort());
  });

  test('a pick outside the pool still shows in the list', () => {
    store.getState().toggleMuscle('chest');
    store.getState().trainContinue();
    // A quads exercise has no business in a chest focus, but once picked it
    // has to stay visible or it could never be un-picked.
    const leg = 'yn8yg1r'; // Dumbbell Goblet Squat, a quads exercise
    store.getState().togglePick(leg);
    const { data, trainKind, selectedMuscles, sessionPicks, pickSeed } = store.getState();
    const list = reviewExercises(data!, trainKind, selectedMuscles, sessionPicks, pickSeed);
    expect(list.some((e) => e.id === leg)).toBe(true);
  });
});
