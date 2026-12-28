import { clockLabel, elapsedLabel, sessionSetCount } from '../src/state/sessionLogic';
import { SessionExercise, SessionSet, WorkoutSession } from '../src/models/liveSession';
import { SetKind } from '../src/models/workout';
import { buildSession, finishToLoggedSession, openingSets, pendingAfter, swapOptions } from '../src/state/sessionLogic';
import { loadGymData } from '../src/persistence/gymData';
import { HOLD_LEAD_IN, holdLead, holdRemaining, holding, store } from '../src/state/store';
import { MemoryBlobStorage } from '../src/platform/storage';
import type { Json } from '../src/models/json';

describe('opening sets', () => {
  test('defaults to 3 × 10 @ 20kg with no history', () => {
    const data = loadGymData({});
    const sets = openingSets(data, 'EIeI8Vf');
    expect(sets.map((s) => [s.reps, s.weight, s.done])).toEqual([
      [10, 20, false],
      [10, 20, false],
      [10, 20, false],
    ]);
  });

  test('seeds from the most recent working sets', () => {
    const data = loadGymData({
      sessions: [
        {
          d: '2026-10-01T18:00:00.000',
          dur: 3600,
          ex: [{ id: 'EIeI8Vf', n: 'Barbell Bench Press', p: 'chest', s: [{ r: 5, w: 60 }, { r: 5, w: 62.5 }] }],
        },
      ],
    } as Json);
    expect(openingSets(data, 'EIeI8Vf').map((s) => [s.reps, s.weight])).toEqual([
      [5, 60],
      [5, 62.5],
    ]);
  });
});

describe('buildSession', () => {
  test('creates one SessionExercise per known id, in order', () => {
    const s = buildSession(loadGymData({}), ['EIeI8Vf', 'qXTaZnJ', 'not-a-real-id']);
    expect(s.exercises.map((e) => e.id)).toEqual(['EIeI8Vf', 'qXTaZnJ']);
    expect(s.currentIndex).toBe(0);
    expect(s.exercises[0]?.sets).toHaveLength(3);
  });
});

describe('finishToLoggedSession', () => {
  test('logs only done sets, fills the summary', () => {
    const s = buildSession(loadGymData({}), ['EIeI8Vf']);
    s.exercises[0]!.sets[0]!.done = true;
    s.exercises[0]!.sets[1]!.done = true;
    const entry = finishToLoggedSession(s, 1800);
    expect(entry).not.toBeNull();
    expect(entry?.durationSec).toBe(1800);
    expect(entry?.exercises[0]?.sets).toHaveLength(2);
    expect(entry?.volume).toBe(400); // 2 × (10 × 20)
    expect(s.summarySets).toBe(2);
    expect(s.summaryVolume).toBe(400);
    expect(s.complete).toBe(true);
  });

  test('null when nothing was done', () => {
    const s = buildSession(loadGymData({}), ['EIeI8Vf']);
    expect(finishToLoggedSession(s, 600)).toBeNull();
  });
});

describe('pendingAfter', () => {
  test('finds the next exercise with an undone set, wrapping', () => {
    const s = buildSession(loadGymData({}), ['EIeI8Vf', 'qXTaZnJ']);
    // mark all of exercise 1 done
    s.exercises[1]!.sets.forEach((st) => (st.done = true));
    expect(pendingAfter(s, 0)).toBeNull(); // only ex1 after ex0, and it's done
    expect(pendingAfter(s, 1)).toBe(0); // wraps to ex0 (still undone)
  });
});

describe('session clock and set tally', () => {
  test('clockLabel is m:ss and never goes negative', () => {
    expect(clockLabel(0)).toBe('0:00');
    expect(clockLabel(9)).toBe('0:09');
    expect(clockLabel(90)).toBe('1:30');
    expect(clockLabel(600)).toBe('10:00');
    expect(clockLabel(-5)).toBe('0:00');
  });

  test('elapsedLabel pads the minutes too', () => {
    expect(elapsedLabel(0)).toBe('00:00');
    expect(elapsedLabel(65)).toBe('01:05');
    expect(elapsedLabel(3599)).toBe('59:59');
  });

  test('sessionSetCount counts only the sets that count', () => {
    expect(sessionSetCount(null)).toEqual({ done: 0, total: 0 });
    const s = new WorkoutSession();
    s.exercises = [
      new SessionExercise('EIeI8Vf', 'Bench', 'chest', [
        new SessionSet(8, 40, true, SetKind.warmup),
        new SessionSet(8, 80, true, SetKind.normal),
        new SessionSet(8, 80, false, SetKind.normal),
      ]),
    ];
    // the warm-up is excluded from both halves of the tally
    expect(sessionSetCount(s)).toEqual({ done: 1, total: 2 });
  });
});

describe('logging a set carries forward', () => {
  const live = (): WorkoutSession => {
    const s = new WorkoutSession();
    s.exercises = [
      new SessionExercise('EIeI8Vf', 'Bench', 'chest', [
        new SessionSet(8, 80, false),
        new SessionSet(8, 80, false),
        new SessionSet(8, 80, false),
      ]),
    ];
    return s;
  };

  const seed = async (session: WorkoutSession): Promise<void> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const d = store.getState().data!;
    store.setState({ data: { ...d, collections: { ...d.collections, live: session } } });
  };

  test('changing a set fills the untouched ones after it, as Dart does', async () => {
    await seed(live());
    store.getState().bumpWeight(0, 0, 1); // +1 step on set 1
    const sets = store.getState().data!.collections.live!.exercises[0]!.sets;
    expect(sets[0]!.weight).toBe(82.5);
    expect(sets[1]!.weight).toBe(82.5);
    expect(sets[2]!.weight).toBe(82.5);
  });

  test('it stops at a set you have already ticked', async () => {
    const s = live();
    s.exercises[0]!.sets[1]!.done = true;
    await seed(s);
    store.getState().bumpReps(0, 0, 2);
    const sets = store.getState().data!.collections.live!.exercises[0]!.sets;
    expect(sets[0]!.reps).toBe(10);
    expect(sets[1]!.reps).toBe(8); // ticked, so left alone
    expect(sets[2]!.reps).toBe(8); // and the run stops there
  });

  test('it stops at a set that was already different', async () => {
    const s = live();
    s.exercises[0]!.sets[1]!.weight = 60;
    await seed(s);
    store.getState().bumpWeight(0, 0, 1);
    const sets = store.getState().data!.collections.live!.exercises[0]!.sets;
    expect(sets[0]!.weight).toBe(82.5);
    expect(sets[1]!.weight).toBe(60);
    expect(sets[2]!.weight).toBe(80);
  });

  test('seconds snap to the step before stepping', async () => {
    const s = live();
    s.exercises[0]!.sets[0]!.sec = 47;
    await seed(s);
    store.getState().bumpSessionSeconds(0, 0, 15);
    // Dart: round(47/15)*15 + 15 = 45 + 15 = 60
    expect(store.getState().data!.collections.live!.exercises[0]!.sets[0]!.sec).toBe(60);
  });

  test('distance steps in display units and never goes negative', async () => {
    await seed(live());
    store.getState().bumpSessionDistance(0, 0, 1);
    const km = store.getState().data!.collections.live!.exercises[0]!.sets[0]!.km;
    expect(km).toBeGreaterThan(0);
    store.getState().bumpSessionDistance(0, 0, -5);
    expect(store.getState().data!.collections.live!.exercises[0]!.sets[0]!.km).toBe(0);
  });
});

describe('the hold clock', () => {
  const seed = async (sec: number | null, id = 'superman-hold'): Promise<void> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const s = new WorkoutSession();
    s.exercises = [new SessionExercise(id, 'Hold', 'chest', [new SessionSet(1, 0, false, SetKind.normal, null, sec)])];
    const d = store.getState().data!;
    store.setState({ data: { ...d, collections: { ...d.collections, live: s } } });
  };

  test('starting a hold sets a 5s lead-in, then the set length', async () => {
    await seed(45);
    store.getState().startHold(0, 0);
    const g = store.getState();
    expect(g.holdTotal).toBe(45);
    expect(holdLead(g)).toBeGreaterThan(0);
    expect(holdLead(g)).toBeLessThanOrEqual(HOLD_LEAD_IN);
    // the hold itself has not started counting down yet
    expect(holdRemaining(g)).toBe(45);
    expect(holding(g)).toBe(true);
  });

  test('a missing length falls back to 30s, and it is clamped', async () => {
    await seed(null);
    store.getState().startHold(0, 0);
    expect(store.getState().holdTotal).toBe(30);
    await seed(99999);
    store.getState().startHold(0, 0);
    expect(store.getState().holdTotal).toBe(18000);
  });

  test('pausing freezes the clock and resuming restores it', async () => {
    await seed(60);
    store.getState().startHold(0, 0);
    const before = holdRemaining(store.getState());
    store.getState().toggleHoldPause();
    expect(store.getState().holdPaused).toBe(true);
    expect(holdRemaining(store.getState())).toBe(before);
    store.getState().toggleHoldPause();
    expect(store.getState().holdPaused).toBe(false);
    expect(holding(store.getState())).toBe(true);
  });

  test('stopping clears the clock without ticking the set', async () => {
    await seed(30);
    store.getState().startHold(0, 0);
    store.getState().stopHold();
    expect(holding(store.getState())).toBe(false);
    expect(store.getState().holdExIdx).toBe(-1);
    expect(store.getState().data!.collections.live!.exercises[0]!.sets[0]!.done).toBe(false);
  });

  test('finishing ticks the set it was running', async () => {
    await seed(30);
    store.getState().startHold(0, 0);
    store.getState().finishHold();
    expect(holding(store.getState())).toBe(false);
    expect(store.getState().data!.collections.live!.exercises[0]!.sets[0]!.done).toBe(true);
  });
});

describe('changing the exercises mid-workout', () => {
  const seed = async (ids: string[]): Promise<void> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const s = new WorkoutSession();
    s.exercises = ids.map((id) => new SessionExercise(id, id, 'chest', [new SessionSet(8, 80, false)]));
    const d = store.getState().data!;
    store.setState({ data: { ...d, collections: { ...d.collections, live: s } } });
  };
  const ids = (): string[] =>
    store.getState().data!.collections.live!.exercises.map((e) => e.id);

  test('adding lands after the current exercise and selects it', async () => {
    await seed(['EIeI8Vf', 'SpYC0Kp']);
    store.getState().addExerciseToSession('I4hDWkc');
    expect(ids()).toEqual(['EIeI8Vf', 'I4hDWkc', 'SpYC0Kp']);
    expect(store.getState().data!.collections.live!.currentIndex).toBe(1);
  });

  test('an exercise already in the session is not added twice', async () => {
    await seed(['EIeI8Vf']);
    store.getState().addExerciseToSession('EIeI8Vf');
    expect(ids()).toEqual(['EIeI8Vf']);
  });

  test('removing takes it out and keeps the index in range', async () => {
    await seed(['EIeI8Vf', 'SpYC0Kp', 'I4hDWkc']);
    store.setState({
      data: {
        ...store.getState().data!,
        collections: {
          ...store.getState().data!.collections,
          live: Object.assign(store.getState().data!.collections.live!, { currentIndex: 2 }),
        },
      },
    });
    store.getState().removeSessionExercise(2);
    expect(ids()).toEqual(['EIeI8Vf', 'SpYC0Kp']);
    expect(store.getState().data!.collections.live!.currentIndex).toBe(1);
  });

  test('removing the last one discards the session', async () => {
    await seed(['EIeI8Vf']);
    store.getState().removeSessionExercise(0);
    expect(store.getState().data!.collections.live).toBeNull();
  });

  test('swapping an untouched exercise replaces it in place', async () => {
    await seed(['EIeI8Vf', 'SpYC0Kp']);
    store.getState().swapSessionExercise(0, 'I4hDWkc');
    expect(ids()).toEqual(['I4hDWkc', 'SpYC0Kp']);
    expect(store.getState().data!.collections.live!.exercises[0]!.swappedFrom).toBe('EIeI8Vf');
  });

  test('swapping a started exercise keeps the ticked sets and inserts after', async () => {
    await seed(['EIeI8Vf']);
    const live = store.getState().data!.collections.live!;
    live.exercises[0]!.sets = [new SessionSet(8, 80, true), new SessionSet(8, 80, false)];
    store.getState().swapSessionExercise(0, 'I4hDWkc');
    expect(ids()).toEqual(['EIeI8Vf', 'I4hDWkc']);
    // the done set stays on the original, the undone one is gone
    expect(store.getState().data!.collections.live!.exercises[0]!.sets).toHaveLength(1);
    expect(store.getState().data!.collections.live!.exercises[0]!.sets[0]!.done).toBe(true);
    expect(store.getState().data!.collections.live!.currentIndex).toBe(1);
  });

  test('swapOptions offers same-muscle alternatives not already in the session', async () => {
    await seed(['EIeI8Vf']);
    const opts = swapOptions(store.getState().data!, 'EIeI8Vf');
    expect(opts.length).toBeGreaterThan(0);
    expect(opts.every((e) => e.primary === 'chest')).toBe(true);
    expect(opts.some((e) => e.id === 'EIeI8Vf')).toBe(false);
  });
});

describe('keeping a workout as a routine', () => {
  const seed = async (): Promise<void> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const s = new WorkoutSession();
    s.exercises = [
      new SessionExercise('EIeI8Vf', 'Bench', 'chest', [
        new SessionSet(8, 80, true),
        new SessionSet(6, 85, true),
      ]),
      new SessionExercise('SpYC0Kp', 'DB Bench', 'chest', [new SessionSet(10, 30, true)]),
    ];
    const d = store.getState().data!;
    store.setState({ data: { ...d, collections: { ...d.collections, live: s } } });
  };

  test('the routine takes the exercises and the sets become its plan', async () => {
    await seed();
    const id = store.getState().saveSessionAsRoutine('Push A');
    expect(id).not.toBe('');
    const r = store.getState().data!.collections.routines.find((x) => x.id === id)!;
    expect(r.name).toBe('Push A');
    expect(r.exerciseIds).toEqual(['EIeI8Vf', 'SpYC0Kp']);
    const plan = r.plan['EIeI8Vf']!;
    expect(plan).toHaveLength(2);
    expect(plan[0]!.reps).toBe(8);
    expect(plan[0]!.weightKg).toBe(80);
    expect(plan[1]!.reps).toBe(6);
    // the live session remembers which routine it became
    expect(store.getState().data!.collections.live!.routineId).toBe(id);
  });

  test('with nothing savable it makes no routine', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const s = new WorkoutSession();
    s.exercises = [new SessionExercise('not-a-real-id', 'Ghost', 'chest', [new SessionSet(8, 80, true)])];
    const d = store.getState().data!;
    store.setState({ data: { ...d, collections: { ...d.collections, live: s } } });
    expect(store.getState().saveSessionAsRoutine('Nope')).toBe('');
    expect(store.getState().data!.collections.routines).toHaveLength(0);
  });
});
