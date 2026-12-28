import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { LEVEL_LATER_MS, offerLevelUp } from '../src/stats/finish';
import { LoggedExercise, LoggedSession, LoggedSet } from '../src/models/workout';
import { nextStepOf } from '../src/catalog/progressions';

/**
 * Dart _offerLevelUp and the four actions on its card. RN kept levelStay,
 * levelSeen and levelShown in the blob and released them when a workout was
 * deleted, but nothing ever made the offer, so the whole prompt was dark.
 */
const PUSHUP = 'I4hDWkc'; // Push-up, which steps up to something harder
const NEXT = nextStepOf(PUSHUP)!;

function pushupSession(date: Date, reps: number, sets = 3): LoggedSession {
  return new LoggedSession(
    date,
    1800,
    [
      new LoggedExercise(
        PUSHUP,
        'Push-up',
        'chest',
        Array.from({ length: sets }, () => new LoggedSet(reps, 0)),
      ),
    ],
  );
}

beforeEach(() => {
  store.setState({ route: 'home', routeStack: [], data: loadGymData({}), rawDoc: {}, levelUp: null });
});

describe('the offer', () => {
  test('needs two workouts in a row that clear the target', () => {
    const data = store.getState().data!;
    const first = pushupSession(new Date(2026, 10, 1), 12);
    const second = pushupSession(new Date(2026, 10, 3), 12);
    data.collections.sessions.push(first);
    // One workout on its own is not enough.
    expect(offerLevelUp(data, first)).toBeNull();

    data.collections.sessions.push(second);
    const offer = offerLevelUp(data, second);
    expect(offer).not.toBeNull();
    expect(offer?.from).toBe(PUSHUP);
    expect(offer?.to).toBe(NEXT);
    expect(offer?.reps).toBe(8);
  });

  test('short sets do not clear it', () => {
    const data = store.getState().data!;
    data.collections.sessions.push(pushupSession(new Date(2026, 10, 1), 12));
    const weak = pushupSession(new Date(2026, 10, 3), 4);
    data.collections.sessions.push(weak);
    expect(offerLevelUp(data, weak)).toBeNull();
  });

  test('nothing is offered while level hints are off', () => {
    const data = store.getState().data!;
    data.settings.levelHints = false;
    data.collections.sessions.push(pushupSession(new Date(2026, 10, 1), 12));
    const second = pushupSession(new Date(2026, 10, 3), 12);
    data.collections.sessions.push(second);
    expect(offerLevelUp(data, second)).toBeNull();
  });

  test('nor for an exercise you said to keep', () => {
    const data = store.getState().data!;
    data.settings.levelStay = [PUSHUP];
    data.collections.sessions.push(pushupSession(new Date(2026, 10, 1), 12));
    const second = pushupSession(new Date(2026, 10, 3), 12);
    data.collections.sessions.push(second);
    expect(offerLevelUp(data, second)).toBeNull();
  });

  test('nor while it is still quiet', () => {
    const data = store.getState().data!;
    const now = Date.now();
    data.settings.levelSeen = { [PUSHUP]: now + 60_000 };
    data.collections.sessions.push(pushupSession(new Date(2026, 10, 1), 12));
    const second = pushupSession(new Date(2026, 10, 3), 12);
    data.collections.sessions.push(second);
    expect(offerLevelUp(data, second, now)).toBeNull();
  });

  test('nor when the harder one is already in the workout', () => {
    const data = store.getState().data!;
    data.collections.sessions.push(pushupSession(new Date(2026, 10, 1), 12));
    const second = pushupSession(new Date(2026, 10, 3), 12);
    second.exercises.push(new LoggedExercise(NEXT, 'Harder', 'chest', [new LoggedSet(5, 0)]));
    data.collections.sessions.push(second);
    expect(offerLevelUp(data, second)).toBeNull();
  });

  test('nor when the harder one is archived', () => {
    const data = store.getState().data!;
    data.settings.archived = [NEXT];
    data.collections.sessions.push(pushupSession(new Date(2026, 10, 1), 12));
    const second = pushupSession(new Date(2026, 10, 3), 12);
    data.collections.sessions.push(second);
    expect(offerLevelUp(data, second)).toBeNull();
  });
});

describe('the actions', () => {
  function makeOffer(): void {
    const data = store.getState().data!;
    data.collections.sessions.push(pushupSession(new Date(2026, 10, 1), 12));
    const second = pushupSession(new Date(2026, 10, 3), 12);
    data.collections.sessions.push(second);
    store.setState({ levelUp: offerLevelUp(data, second) });
  }

  test('Not now pushes it three weeks out', () => {
    makeOffer();
    const before = Date.now();
    store.getState().levelUpLater();
    expect(store.getState().levelUp).toBeNull();
    const seen = store.getState().data!.settings.levelSeen[PUSHUP] ?? 0;
    expect(seen).toBeGreaterThanOrEqual(before + LEVEL_LATER_MS - 2000);
    expect(store.getState().data!.settings.levelShown[PUSHUP]).toBeUndefined();
  });

  test('Keep this one silences it, and the undo brings it back', () => {
    makeOffer();
    const undo = store.getState().levelUpStay();
    expect(undo).not.toBeNull();
    expect(store.getState().data!.settings.levelStay).toContain(PUSHUP);
    expect(store.getState().levelUp).toBeNull();

    undo!();
    expect(store.getState().data!.settings.levelStay).not.toContain(PUSHUP);
    expect(store.getState().levelUp).not.toBeNull();
  });

  test('swapping is offered only when the routine has the old one', () => {
    makeOffer();
    expect(store.getState().levelUpInRoutine()).toBe(false);
    expect(store.getState().levelUpSwap()).toBeNull();
  });

  test('swapping puts the harder one into the routine, keeping its sets', () => {
    const id = store.getState().createRoutine('Push day');
    store.getState().toggleRoutineExercise(id, PUSHUP);
    store.getState().bumpRoutineSets(id, PUSHUP, 1); // 3 -> 4
    const data = store.getState().data!;
    data.collections.sessions.push(pushupSession(new Date(2026, 10, 1), 12));
    const second = pushupSession(new Date(2026, 10, 3), 12);
    (second as { routineId: string }).routineId = id;
    data.collections.sessions.push(second);
    store.setState({ levelUp: offerLevelUp(data, second) });

    expect(store.getState().levelUpInRoutine()).toBe(true);
    expect(store.getState().levelUpSwap()).not.toBeNull();

    const r = store.getState().data!.collections.routines.find((x) => x.id === id)!;
    expect(r.exerciseIds).toContain(NEXT);
    expect(r.exerciseIds).not.toContain(PUSHUP);
    expect(r.sets[NEXT]).toBe(4);
    expect(r.sets[PUSHUP]).toBeUndefined();
    expect(store.getState().levelUp).toBeNull();
  });
});
