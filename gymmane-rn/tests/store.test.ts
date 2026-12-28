import { store } from '../src/state/store';
import { MemoryBlobStorage } from '../src/platform/storage';
import { loadGymData } from '../src/persistence/gymData';
import type { Json } from '../src/models/json';

beforeEach(() => {
  store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
});

describe('router slice (mirrors FitCore)', () => {
  test('push/pop and stack semantics', () => {
    store.getState().pushRoute('train');
    expect(store.getState().route).toBe('train');
    expect(store.getState().routeStack).toEqual(['home']);
    store.getState().pushRoute('train'); // no self-dup
    expect(store.getState().routeStack).toEqual(['home']);
    store.getState().popRoute();
    expect(store.getState().route).toBe('home');
    expect(store.getState().routeStack).toEqual([]);
  });

  test('tab nav resets the stack; showNav only on tab routes', () => {
    store.getState().pushRoute('exercise-detail');
    store.getState().goProgress();
    expect(store.getState().route).toBe('progress');
    expect(store.getState().routeDepth()).toBe(0);
    expect(store.getState().showNav()).toBe(true);
    store.getState().pushRoute('session');
    expect(store.getState().showNav()).toBe(false);
  });

  test('handleBack reports whether it consumed the gesture', () => {
    store.getState().setRoute('home', true);
    expect(store.getState().handleBack()).toBe(false); // at root
    store.getState().pushRoute('tools');
    expect(store.getState().handleBack()).toBe(true);
    expect(store.getState().route).toBe('home');
  });
});

describe('data slice + persistence', () => {
  test('init on empty storage yields defaults', async () => {
    await store.getState().init(new MemoryBlobStorage());
    expect(store.getState().data?.settings.restSeconds).toBe(90);
    expect(store.getState().data?.settings.units).toBe('kg');
  });

  test('init loads an existing blob and preserves unknown keys through a save', async () => {
    const doc: Json = { units: 'lb', rest: 120, moments: [{ f: 'x.jpg', d: '2026-10-01T00:00:00.000' }] };
    const blob = new MemoryBlobStorage(JSON.stringify(doc));
    await store.getState().init(blob);
    expect(store.getState().data?.settings.units).toBe('lb');
    expect(store.getState().data?.settings.restSeconds).toBe(120);

    store.getState().setUnits('kg');
    await store.getState().persistNow();
    const saved = JSON.parse(blob.peek() as string) as Json;
    expect(saved['units']).toBe('kg');
    expect(saved['moments']).toEqual(doc['moments']); // passthrough preserved
  });

  test('mutations update state and round-trip through storage', async () => {
    const blob = new MemoryBlobStorage();
    await store.getState().init(blob);

    store.getState().setThemePref('amoled');
    store.getState().toggleFavorite('EIeI8Vf');
    store.getState().addBodyweight(80);
    await store.getState().persistNow();

    expect(store.getState().data?.settings.themePref).toBe('amoled');
    expect(store.getState().data?.settings.favorites['EIeI8Vf']).toBe(true);
    expect(store.getState().data?.collections.bodyweight.at(-1)?.kg).toBe(80);
    expect(store.getState().data?.collections.profile.weightKg).toBe(80);

    const reloaded = loadGymData(JSON.parse(blob.peek() as string) as Json);
    expect(reloaded.settings.themePref).toBe('amoled');
    expect(reloaded.settings.favorites['EIeI8Vf']).toBe(true);
    expect(reloaded.collections.bodyweight.at(-1)?.kg).toBe(80);
  });

  test('live session: start → toggle → finish logs a session', async () => {
    const blob = new MemoryBlobStorage();
    await store.getState().init(blob);

    store.getState().startSession(['EIeI8Vf']);
    expect(store.getState().route).toBe('session');
    expect(store.getState().data?.collections.live?.exercises).toHaveLength(1);

    store.getState().toggleSet(0, 0);
    expect(store.getState().data?.collections.live?.exercises[0]?.sets[0]?.done).toBe(true);

    store.getState().finishSession();
    expect(store.getState().data?.collections.live).toBeNull();
    expect(store.getState().data?.collections.sessions).toHaveLength(1);
    expect(store.getState().data?.collections.sessions[0]?.exercises[0]?.sets).toHaveLength(1);
    // finishing now opens the post-workout summary; dismissing returns home
    expect(store.getState().route).toBe('finish');
    expect(store.getState().lastFinish).not.toBeNull();
    store.getState().dismissFinish();
    expect(store.getState().route).toBe('home');
    expect(store.getState().lastFinish).toBeNull();
  });

  test('discardSession drops the live session without logging', async () => {
    await store.getState().init(new MemoryBlobStorage());
    store.getState().startSession(['EIeI8Vf']);
    store.getState().toggleSet(0, 0);
    store.getState().discardSession();
    expect(store.getState().data?.collections.live).toBeNull();
    expect(store.getState().data?.collections.sessions).toHaveLength(0);
  });

  test('routines: create → add exercise → schedule → start', async () => {
    await store.getState().init(new MemoryBlobStorage());
    const id = store.getState().createRoutine('Push');
    expect(store.getState().data?.collections.routines).toHaveLength(1);

    store.getState().toggleRoutineExercise(id, 'EIeI8Vf');
    store.getState().setRoutineSetCount(id, 'EIeI8Vf', 4);
    expect(store.getState().data?.collections.routines[0]?.exerciseIds).toEqual(['EIeI8Vf']);
    expect(store.getState().data?.collections.routines[0]?.sets['EIeI8Vf']).toBe(4);

    store.getState().togglePlanDay(1, id);
    expect(store.getState().data?.settings.weeklyPlan[1]).toBe(id);
    store.getState().togglePlanDay(1, id); // toggle off
    expect(store.getState().data?.settings.weeklyPlan[1]).toBeUndefined();

    store.getState().startRoutineSession(id);
    expect(store.getState().route).toBe('session');
    expect(store.getState().data?.collections.live?.exercises[0]?.id).toBe('EIeI8Vf');
    expect(store.getState().data?.collections.live?.exercises[0]?.sets).toHaveLength(4);
  });

  test('deleteRoutine removes it and clears its weekly-plan entries', async () => {
    await store.getState().init(new MemoryBlobStorage());
    const id = store.getState().createRoutine('Legs');
    store.getState().toggleRoutineExercise(id, 'qXTaZnJ');
    store.getState().togglePlanDay(3, id);
    store.getState().deleteRoutine(id);
    expect(store.getState().data?.collections.routines).toHaveLength(0);
    expect(store.getState().data?.settings.weeklyPlan[3]).toBeUndefined();
  });

  test('debounced persistence coalesces and eventually saves', async () => {
    jest.useFakeTimers();
    try {
      const blob = new MemoryBlobStorage();
      await store.getState().init(blob);
      store.getState().setUnits('lb');
      store.getState().setRestSeconds(75);
      expect(blob.peek()).toBeNull(); // not written yet
      jest.runOnlyPendingTimers();
      await Promise.resolve(); // let the async persistNow settle
      expect(JSON.parse(blob.peek() as string)['units']).toBe('lb');
    } finally {
      jest.useRealTimers();
    }
  });
});
