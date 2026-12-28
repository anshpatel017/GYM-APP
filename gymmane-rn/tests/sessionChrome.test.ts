import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { warmupSetsFor } from '../src/state/sessionLogic';
import { SessionSet, SetKind } from '../src/models';
import { Units } from '../src/utils/units';

/**
 * Dart's session chrome in workout_state.dart: pause, lock, the warm-up ramp
 * and reordering the workout. RN had none of them, so a workout could not be
 * paused, the screen could not be locked against stray taps, and the
 * overview sheet the progress strip opens did not exist.
 */
const BENCH = 'EIeI8Vf';
const SQUAT = 'yn8yg1r';
const PUSHUP = 'I4hDWkc';

beforeEach(() => {
  store.setState({
    route: 'home',
    routeStack: [],
    data: loadGymData({}),
    rawDoc: {},
    sessionPaused: false,
    sessionPausedSec: 0,
    sessionLocked: false,
  });
});

describe('pause', () => {
  test('holds the clock and lets it carry on', () => {
    store.getState().startSession([BENCH]);
    store.setState({ sessionStartedMs: Date.now() - 30_000 });
    expect(store.getState().sessionElapsedSec()).toBe(30);

    store.getState().toggleSessionPause();
    expect(store.getState().sessionPaused).toBe(true);
    expect(store.getState().sessionElapsedSec()).toBe(30);
    // Time passing while paused does not count.
    store.setState({ sessionPausedSec: 30 });
    expect(store.getState().sessionElapsedSec()).toBe(30);

    store.getState().toggleSessionPause();
    expect(store.getState().sessionPaused).toBe(false);
    expect(store.getState().sessionElapsedSec()).toBe(30);
  });

  test('freezes the rest timer and puts it back', () => {
    store.getState().startSession([BENCH]);
    store.getState().startRest();
    const live = store.getState().data!.collections.live!;
    const before = live.restRemaining;
    expect(before).toBeGreaterThan(0);

    store.getState().toggleSessionPause();
    expect(live.restEndsAt).toBeNull();
    expect(live.restFrozen).toBe(before);
    // Dart keeps showing the frozen value while paused.
    expect(live.restRemaining).toBe(before);

    store.getState().toggleSessionPause();
    expect(live.restFrozen).toBeNull();
    expect(live.restEndsAt).not.toBeNull();
  });

  test('starting a session clears a pause left over from the last one', () => {
    store.setState({ sessionPaused: true, sessionPausedSec: 99 });
    store.getState().startSession([BENCH]);
    expect(store.getState().sessionPaused).toBe(false);
    expect(store.getState().sessionPausedSec).toBe(0);
  });
});

describe('lock', () => {
  test('toggles, and can be set outright', () => {
    expect(store.getState().sessionLocked).toBe(false);
    store.getState().toggleSessionLock();
    expect(store.getState().sessionLocked).toBe(true);
    store.getState().toggleSessionLock(true);
    expect(store.getState().sessionLocked).toBe(true);
    store.getState().toggleSessionLock(false);
    expect(store.getState().sessionLocked).toBe(false);
  });
});

describe('the warm-up ramp', () => {
  const kg = new Units({ units: 'kg', stepKg: 2.5, stepLb: 5 });

  test('is four tenths, six tenths and eight tenths of the top set', () => {
    const sets = [new SessionSet(5, 100, false), new SessionSet(5, 100, false)];
    const warm = warmupSetsFor(sets, kg);
    expect(warm.map((w) => [w.reps, w.weight])).toEqual([
      [10, 40],
      [5, 60],
      [3, 80],
    ]);
    for (const w of warm) expect(w.kind).toBe(SetKind.warmup);
  });

  test('rounds to the plate step', () => {
    const warm = warmupSetsFor([new SessionSet(5, 97, false)], kg);
    for (const w of warm) expect(w.weight % 2.5).toBeCloseTo(0, 5);
  });

  test('bodyweight gets one set at half the reps', () => {
    const warm = warmupSetsFor([new SessionSet(20, 0, false)], kg);
    expect(warm).toHaveLength(1);
    expect(warm[0]?.reps).toBe(10);
    expect(warm[0]?.weight).toBe(0);
  });

  test('nothing at all below two reps, or with no sets', () => {
    expect(warmupSetsFor([new SessionSet(1, 0, false)], kg)).toEqual([]);
    expect(warmupSetsFor([], kg)).toEqual([]);
  });

  test('the store adds them in front, and takes them away again', () => {
    store.getState().startSession([BENCH]);
    const ex = store.getState().data!.collections.live!.exercises[0]!;
    ex.sets.forEach((st) => {
      st.weight = 100;
    });
    expect(store.getState().hasWarmup(0)).toBe(false);

    store.getState().addWarmupSets(0);
    expect(store.getState().hasWarmup(0)).toBe(true);
    expect(ex.sets[0]?.kind).toBe(SetKind.warmup);

    // Dart does not stack a second ramp on top.
    const n = ex.sets.length;
    store.getState().addWarmupSets(0);
    expect(ex.sets.length).toBe(n);

    store.getState().removeWarmupSets(0);
    expect(store.getState().hasWarmup(0)).toBe(false);
  });

  test('a warm-up set already ticked is kept', () => {
    store.getState().startSession([BENCH]);
    const ex = store.getState().data!.collections.live!.exercises[0]!;
    ex.sets.forEach((st) => {
      st.weight = 100;
    });
    store.getState().addWarmupSets(0);
    ex.sets[0]!.done = true;
    store.getState().removeWarmupSets(0);
    expect(ex.sets.filter((st) => st.kind === SetKind.warmup)).toHaveLength(1);
  });
});

describe('reordering the workout', () => {
  test('moves an exercise and keeps you on the one you were doing', () => {
    store.getState().startSession([BENCH, SQUAT, PUSHUP]);
    const live = () => store.getState().data!.collections.live!;
    expect(live().exercises.map((e) => e.id)).toEqual([BENCH, SQUAT, PUSHUP]);

    // Dart's indices are pre-lift, so moving the third up one is (2, 1).
    store.getState().reorderSessionExercise(2, 1);
    expect(live().exercises.map((e) => e.id)).toEqual([BENCH, PUSHUP, SQUAT]);
    // Still on the first exercise.
    expect(live().currentIndex).toBe(0);
  });

  test('the current index follows the exercise you were on', () => {
    store.getState().startSession([BENCH, SQUAT, PUSHUP]);
    store.getState().goToExercise(2);
    store.getState().reorderSessionExercise(2, 0);
    expect(store.getState().data!.collections.live!.currentIndex).toBe(0);
  });

  test('a move to the same place changes nothing', () => {
    store.getState().startSession([BENCH, SQUAT]);
    store.getState().reorderSessionExercise(0, 0);
    expect(store.getState().data!.collections.live!.exercises.map((e) => e.id)).toEqual([
      BENCH,
      SQUAT,
    ]);
  });
});
