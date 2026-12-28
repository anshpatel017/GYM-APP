import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { SessionSet, SetKind } from '../src/models';

/**
 * Dart saveSessionIntoRoutine / sessionEditedRoutine / insertSet /
 * renameSession. Pushing a changed workout back into the routine it came
 * from had no counterpart at all, and `LoggedSession.name` round-tripped
 * without anything able to set it.
 */
const BENCH = 'EIeI8Vf';
const PUSHUP = 'I4hDWkc';
const FLY = 'yz9nUhF';

beforeEach(() => {
  store.setState({
    route: 'home',
    routeStack: [],
    data: loadGymData({}),
    rawDoc: {},
    finishedSession: null,
    finishedEntry: null,
  });
});

function routineWith(ids: string[]): string {
  const id = store.getState().createRoutine('Push day');
  for (const x of ids) store.getState().toggleRoutineExercise(id, x);
  return id;
}

describe('sessionEditedRoutine', () => {
  test('is false for a workout that still matches its routine', () => {
    const id = routineWith([BENCH, PUSHUP]);
    store.getState().startRoutineSession(id);
    expect(store.getState().sessionEditedRoutine()).toBe(false);
  });

  test('is true once an exercise is added', () => {
    const id = routineWith([BENCH]);
    store.getState().startRoutineSession(id);
    store.getState().addExerciseToSession(FLY);
    expect(store.getState().sessionEditedRoutine()).toBe(true);
  });

  test('is false for a workout with no routine at all', () => {
    store.getState().startSession([BENCH]);
    expect(store.getState().sessionEditedRoutine()).toBe(false);
  });
});

describe('saveSessionIntoRoutine', () => {
  test('adds what you added', () => {
    const id = routineWith([BENCH]);
    store.getState().startRoutineSession(id);
    store.getState().addExerciseToSession(FLY);
    store.getState().saveSessionIntoRoutine();

    const r = store.getState().data!.collections.routines.find((x) => x.id === id)!;
    expect(r.exerciseIds).toEqual([BENCH, FLY]);
  });

  test('drops what you dropped', () => {
    const id = routineWith([BENCH, PUSHUP]);
    store.getState().startRoutineSession(id);
    store.getState().removeSessionExercise(1);
    store.getState().saveSessionIntoRoutine();

    const r = store.getState().data!.collections.routines.find((x) => x.id === id)!;
    expect(r.exerciseIds).toEqual([BENCH]);
  });

  test('keeps the order you trained in', () => {
    const id = routineWith([BENCH, PUSHUP]);
    store.getState().startRoutineSession(id);
    store.getState().reorderSessionExercise(1, 0);
    store.getState().saveSessionIntoRoutine();

    const r = store.getState().data!.collections.routines.find((x) => x.id === id)!;
    expect(r.exerciseIds).toEqual([PUSHUP, BENCH]);
  });

  test('a swapped exercise replaces the one it came from', () => {
    const id = routineWith([BENCH]);
    store.getState().startRoutineSession(id);
    store.getState().swapSessionExercise(0, FLY);
    store.getState().saveSessionIntoRoutine();

    const r = store.getState().data!.collections.routines.find((x) => x.id === id)!;
    expect(r.exerciseIds).toEqual([FLY]);
  });

  test('does nothing for a workout with no routine', () => {
    store.getState().startSession([BENCH]);
    const before = store.getState().data!.collections.routines.length;
    store.getState().saveSessionIntoRoutine();
    expect(store.getState().data!.collections.routines).toHaveLength(before);
  });
});

describe('insertSet', () => {
  test('puts a set back where it was', () => {
    store.getState().startSession([BENCH]);
    const ex = store.getState().data!.collections.live!.exercises[0]!;
    const n = ex.sets.length;
    const gone = store.getState().removeSet(0, 1);
    expect(gone).not.toBeNull();
    expect(ex.sets).toHaveLength(n - 1);

    store.getState().insertSet(0, 1, gone!);
    expect(ex.sets).toHaveLength(n);
    expect(ex.sets[1]).toBe(gone);
  });

  test('an index past the end lands on the end', () => {
    store.getState().startSession([BENCH]);
    const ex = store.getState().data!.collections.live!.exercises[0]!;
    store.getState().insertSet(0, 99, new SessionSet(5, 50, false, SetKind.drop));
    expect(ex.sets[ex.sets.length - 1]?.kind).toBe(SetKind.drop);
  });
});

describe('renameSession', () => {
  test('names a logged workout, and an empty name clears it', () => {
    store.getState().startSession([BENCH]);
    store.getState().toggleSet(0, 0);
    store.getState().finishSession();
    const logged = store.getState().data!.collections.sessions[0]!;

    store.getState().renameSession(logged, '  Leg day  ');
    expect(logged.name).toBe('Leg day');

    store.getState().renameSession(logged, '   ');
    expect(logged.name).toBeNull();
  });

  test('a session that is not in the history is left alone', () => {
    store.getState().startSession([BENCH]);
    store.getState().toggleSet(0, 0);
    store.getState().finishSession();
    const logged = store.getState().data!.collections.sessions[0]!;
    const other = Object.create(Object.getPrototypeOf(logged)) as typeof logged;
    Object.assign(other, logged, { name: null });
    store.getState().renameSession(other, 'Nope');
    expect(other.name).toBeNull();
  });
});
