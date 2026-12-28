import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';

/**
 * Dart nextRoutineToday / startNextRoutine / resumeLoggedSession. None had a
 * counterpart, so a day with two routines had no way to roll into the second
 * one, and a workout filed by mistake could not be picked back up.
 */
const BENCH = 'EIeI8Vf';
const PUSHUP = 'I4hDWkc';

beforeEach(() => {
  store.setState({
    route: 'home',
    routeStack: [],
    data: loadGymData({}),
    rawDoc: {},
    finishedSession: null,
    finishedEntry: null,
    lastFinish: null,
  });
});

function routineOnEveryDay(name: string, ids: string[]): string {
  const id = store.getState().createRoutine(name);
  for (const x of ids) store.getState().toggleRoutineExercise(id, x);
  // Dart plans by weekday: weeklyPlan holds the main one, planExtras the
  // rest when multiPlan is on.
  const d = store.getState().data!;
  d.settings.multiPlan = true;
  for (let wd = 1; wd <= 7; wd++) {
    if (d.settings.weeklyPlan[wd] == null || d.settings.weeklyPlan[wd] === '') {
      d.settings.weeklyPlan[wd] = id;
    } else {
      d.settings.planExtras[wd] = [...(d.settings.planExtras[wd] ?? []), id];
    }
  }
  return id;
}

describe('nextRoutineToday', () => {
  test('is null when nothing else is due', () => {
    const a = routineOnEveryDay('A', [BENCH]);
    store.getState().startRoutineSession(a);
    expect(store.getState().nextRoutineToday()).toBeNull();
  });

  test('finds the other routine due today', () => {
    const a = routineOnEveryDay('A', [BENCH]);
    const b = routineOnEveryDay('B', [PUSHUP]);
    store.getState().startRoutineSession(a);
    expect(store.getState().nextRoutineToday()?.id).toBe(b);
  });

  test('is null for a workout being logged for a past day', () => {
    routineOnEveryDay('A', [BENCH]);
    const b = routineOnEveryDay('B', [PUSHUP]);
    store.getState().startRoutineSession(b, new Date(2026, 9, 7));
    expect(store.getState().nextRoutineToday()).toBeNull();
  });

  test('startNextRoutine opens it', () => {
    const a = routineOnEveryDay('A', [BENCH]);
    const b = routineOnEveryDay('B', [PUSHUP]);
    store.getState().startRoutineSession(a);
    store.getState().toggleSet(0, 0);
    store.getState().finishSession();

    store.getState().startNextRoutine();
    expect(store.getState().data!.collections.live?.routineId).toBe(b);
    expect(store.getState().route).toBe('session');
  });
});

describe('resumeLoggedSession', () => {
  test('takes it back out of the history with its sets ticked', () => {
    store.getState().startSession([BENCH]);
    store.getState().toggleSet(0, 0);
    store.getState().toggleSet(0, 1);
    store.getState().finishSession();
    const logged = store.getState().data!.collections.sessions[0]!;
    const setCount = logged.exercises[0]!.sets.length;

    store.getState().resumeLoggedSession(logged);
    expect(store.getState().data!.collections.sessions).toHaveLength(0);
    const live = store.getState().data!.collections.live!;
    expect(live.exercises[0]?.sets).toHaveLength(setCount);
    expect(live.exercises[0]?.sets.every((st) => st.done)).toBe(true);
    expect(store.getState().route).toBe('session');
  });

  test('one from another day comes back as a manual session', () => {
    store.getState().startPicking(new Date(2026, 9, 7));
    store.getState().startSession([BENCH]);
    store.getState().setManualMinutes(40);
    store.getState().toggleSet(0, 0);
    store.getState().finishSession();
    const logged = store.getState().data!.collections.sessions[0]!;

    store.getState().resumeLoggedSession(logged);
    const live = store.getState().data!.collections.live!;
    expect(live.manual).toBe(true);
    expect(store.getState().manualMinutes()).toBe(40);
  });

  test('it will not run over a workout already going', () => {
    store.getState().startSession([BENCH]);
    store.getState().toggleSet(0, 0);
    store.getState().finishSession();
    const logged = store.getState().data!.collections.sessions[0]!;

    store.getState().startSession([PUSHUP]);
    store.getState().resumeLoggedSession(logged);
    // The live workout is untouched and the filed one is still filed.
    expect(store.getState().data!.collections.live?.exercises[0]?.id).toBe(PUSHUP);
    expect(store.getState().data!.collections.sessions).toHaveLength(1);
  });
});
