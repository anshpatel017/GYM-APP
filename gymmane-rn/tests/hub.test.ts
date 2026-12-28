import { store } from '../src/state/store';
import { MemoryBlobStorage } from '../src/platform/storage';
import { awardsList, awardCount, awardValueFor } from '../src/stats/awardState';
import { loadGymData } from '../src/persistence/gymData';
import { AwardId } from '../src/catalog/awards';
import { PlannedSet, SetKind, type LoggedSession } from '../src/models/workout';
import {
  chainAt,
  inSuperset,
  pendingRoutinesOn,
  routineGroups,
  routineOn,
  routineSets,
  routinesInGroup,
  routinesOn,
  folderHue,
  kFolderHues,
} from '../src/state/routineLogic';
import { saveGymData } from '../src/persistence/gymData';
import { kProgramTemplates } from '../src/catalog/programTemplates';
import { allExercises, filteredExercises, kindOf, mergeTargets, modeOf } from '../src/catalog/library';
import type { GymData } from '../src/persistence/gymData';
import type { Json } from '../src/models/json';

const fresh = async (doc: object = {}): Promise<void> => {
  store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
  await store.getState().init(new MemoryBlobStorage(JSON.stringify(doc)));
};

describe('notes (journal) store', () => {
  test('save → list, edit in place, delete', async () => {
    await fresh();
    store.getState().saveNote({ exerciseId: '', kind: 1, text: 'Leg day plan\nSquat heavy' });
    let notes = store.getState().data!.collections.notes;
    expect(notes).toHaveLength(1);
    expect(notes[0]!.kind).toBe(1);
    expect(notes[0]!.title).toBe('Leg day plan');
    expect(notes[0]!.body).toBe('Squat heavy');

    const id = notes[0]!.id;
    store.getState().saveNote({ id, exerciseId: 'EIeI8Vf', kind: 2, text: 'Hit a PR' });
    notes = store.getState().data!.collections.notes;
    expect(notes).toHaveLength(1); // edited in place, keeps id
    expect(notes[0]!.id).toBe(id);
    expect(notes[0]!.exerciseId).toBe('EIeI8Vf');
    expect(notes[0]!.kind).toBe(2);

    store.getState().deleteNote(id);
    expect(store.getState().data!.collections.notes).toHaveLength(0);
  });

  test('empty text is ignored', async () => {
    await fresh();
    store.getState().saveNote({ exerciseId: '', kind: 0, text: '   ' });
    expect(store.getState().data!.collections.notes).toHaveLength(0);
  });

  test('openNoteEditor routes and seeds the draft exercise', async () => {
    await fresh();
    store.getState().openNoteEditor({ exerciseId: 'EIeI8Vf' });
    expect(store.getState().route).toBe('note-edit');
    expect(store.getState().noteDraftExerciseId).toBe('EIeI8Vf');
    expect(store.getState().activeNoteId).toBeNull();
  });
});

describe('places store', () => {
  test('add defaults to Bodyweight, toggle gear, set active, delete clears active', async () => {
    await fresh();
    const id = store.getState().addPlace('  Home Gym  ');
    expect(id).not.toBe('');
    let place = store.getState().data!.collections.places[0]!;
    expect(place.name).toBe('Home Gym'); // trimmed
    expect(place.equipment.has('Bodyweight')).toBe(true);

    store.getState().togglePlaceEquipment(id, 'Barbell');
    place = store.getState().data!.collections.places[0]!;
    expect(place.equipment.has('Barbell')).toBe(true);
    store.getState().togglePlaceEquipment(id, 'Barbell');
    expect(store.getState().data!.collections.places[0]!.equipment.has('Barbell')).toBe(false);

    store.getState().setActivePlace(id);
    expect(store.getState().data!.settings.activePlaceId).toBe(id);
    store.getState().setActivePlace(id); // toggles off
    expect(store.getState().data!.settings.activePlaceId).toBe('');

    store.getState().setActivePlace(id);
    store.getState().deletePlace(id);
    expect(store.getState().data!.collections.places).toHaveLength(0);
    expect(store.getState().data!.settings.activePlaceId).toBe('');
  });

  test('rename trims; blank name ignored', async () => {
    await fresh();
    const id = store.getState().addPlace('A');
    store.getState().renamePlace(id, '  Barbell Club ');
    expect(store.getState().data!.collections.places[0]!.name).toBe('Barbell Club');
    store.getState().renamePlace(id, '   ');
    expect(store.getState().data!.collections.places[0]!.name).toBe('Barbell Club');
  });

  test('empty name is not added', async () => {
    await fresh();
    expect(store.getState().addPlace('   ')).toBe('');
    expect(store.getState().data!.collections.places).toHaveLength(0);
  });
});

describe('tools routing', () => {
  test('openTool/closeTool push and pop', async () => {
    await fresh();
    store.getState().goTools();
    expect(store.getState().route).toBe('tools');
    store.getState().openTool('rm');
    expect(store.getState().route).toBe('tool-detail');
    expect(store.getState().activeToolId).toBe('rm');
    store.getState().closeTool();
    expect(store.getState().route).toBe('tools');
    expect(store.getState().activeToolId).toBeNull();
  });
});

describe('importPlan', () => {
  test('creates routines from JSON with matched exercises and schedules days', async () => {
    await fresh();
    const plan = JSON.stringify({
      routines: [
        {
          name: 'Push',
          days: ['mon', 'thu'],
          exercises: [
            { name: 'Barbell Bench Press', sets: 4, reps: 6 },
            { name: 'Overhead Press', sets: 3, reps: 8 },
          ],
        },
      ],
    });
    const res = store.getState().importPlan(plan);
    expect(res.routines).toBe(1);
    expect(res.added).toBeGreaterThanOrEqual(2);
    const routines = store.getState().data!.collections.routines;
    expect(routines).toHaveLength(1);
    expect(routines[0]!.name).toBe('Push');
    expect(routines[0]!.exerciseIds.length).toBeGreaterThanOrEqual(2);
    const plan2 = store.getState().data!.settings.weeklyPlan;
    expect(plan2[1]).toBe(routines[0]!.id); // Monday
    expect(plan2[4]).toBe(routines[0]!.id); // Thursday
  });

  test('garbage input creates nothing', async () => {
    await fresh();
    const res = store.getState().importPlan('not json at all');
    expect(res.routines).toBe(0);
    expect(store.getState().data!.collections.routines).toHaveLength(0);
  });
});

describe('awards', () => {
  test('onboarded award is earned once onboarded; counts rise with sessions', () => {
    const data = loadGymData({ onboarded: true });
    const list = awardsList(data);
    expect(list).toHaveLength(20);
    const firstStep = list.find((a) => a.id === AwardId.firstStep)!;
    expect(firstStep.earned).toBe(true);
    expect(awardValueFor(data, 'onboarded')).toBe(1);
    // no sessions yet → firstWorkout not earned
    expect(list.find((a) => a.id === AwardId.firstWorkout)!.earned).toBe(false);
    expect(awardCount(data)).toBeGreaterThanOrEqual(1);
  });

  test('a recorded award date marks it earned regardless of live value', () => {
    const data = loadGymData({ awards: { [AwardId.streak100]: '2026-01-01T00:00:00.000' } });
    const streak100 = awardsList(data).find((a) => a.id === AwardId.streak100)!;
    expect(streak100.earned).toBe(true);
    expect(streak100.date).not.toBeNull();
  });
});

describe('session set kinds + RPE', () => {
  test('cycleSetKind walks normal → warm-up → drop → failure → rest-pause → normal', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage());
    store.getState().startSession(['EIeI8Vf']);
    const setOf = () => store.getState().data!.collections.live!.exercises[0]!.sets[0]!;
    expect(setOf().kind).toBe(0); // normal
    const seen: number[] = [];
    for (let i = 0; i < 5; i++) {
      store.getState().cycleSetKind(0, 0);
      seen.push(setOf().kind);
    }
    expect(seen).toEqual([1, 2, 3, 4, 0]); // warmup, drop, failure, restPause, back to normal
  });

  test('setSetRpe clamps to 1..10 and accepts null', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage());
    store.getState().startSession(['EIeI8Vf']);
    const setOf = () => store.getState().data!.collections.live!.exercises[0]!.sets[0]!;
    store.getState().setSetRpe(0, 0, 8);
    expect(setOf().rpe).toBe(8);
    store.getState().setSetRpe(0, 0, 99);
    expect(setOf().rpe).toBe(10);
    store.getState().setSetRpe(0, 0, -5);
    expect(setOf().rpe).toBe(1);
    store.getState().setSetRpe(0, 0, null);
    expect(setOf().rpe).toBeNull();
  });

  test('a warm-up set does not count toward the logged session', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage());
    store.getState().startSession(['EIeI8Vf']);
    store.getState().cycleSetKind(0, 0); // → warmup
    store.getState().toggleSet(0, 0);
    store.getState().toggleSet(0, 1); // a normal set
    store.getState().finishSession();
    const logged = store.getState().data!.collections.sessions[0]!;
    expect(logged.exercises[0]!.sets).toHaveLength(2); // both logged
    expect(logged.setCount).toBe(1); // but only the working set counts
  });
});

describe('parked session', () => {
  test('stepOutOfSession leaves the workout live and lands on home', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage());
    store.getState().startSession(['EIeI8Vf']);
    expect(store.getState().route).toBe('session');

    store.getState().stepOutOfSession();
    expect(store.getState().route).toBe('home');
    const live = store.getState().data!.collections.live;
    expect(live).not.toBeNull();
    expect(live!.complete).toBe(false); // still parked, not finished

    // and it is reachable again
    store.getState().setRoute('session');
    expect(store.getState().route).toBe('session');
  });

  test('stepOutOfSession is a no-op when you are not in a session', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage());
    store.getState().goProgress();
    store.getState().stepOutOfSession();
    expect(store.getState().route).toBe('progress');
  });
});

describe('settings data actions', () => {
  test('exportCsvText produces a header plus one row per logged set', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(
      new MemoryBlobStorage(
        JSON.stringify({
          onboarded: true,
          sessions: [
            {
              d: '2026-11-10T10:00:00.000',
              dur: 1800,
              ex: [{ id: 'EIeI8Vf', n: 'Barbell Bench Press', p: 'chest', s: [{ r: 8, w: 60 }, { r: 6, w: 65 }] }],
            },
          ],
        }),
      ),
    );
    const csv = store.getState().exportCsvText();
    const lines = csv.trim().split('\n');
    expect(lines.length).toBe(3); // header + 2 sets
    expect(lines[0]).toContain('date');
    expect(lines[1]).toContain('Barbell Bench Press');
  });

  test('resetAllData clears everything and returns home', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    store.getState().addPlace('Home Gym');
    store.getState().goProgress();
    expect(store.getState().data!.collections.places).toHaveLength(1);

    store.getState().resetAllData();
    expect(store.getState().route).toBe('home');
    expect(store.getState().data!.collections.places).toHaveLength(0);
    expect(store.getState().data!.settings.onboarded).toBe(false);
  });
});

describe('routine planned sets', () => {
  const setup = async (): Promise<string> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const id = store.getState().createRoutine('Push');
    store.getState().toggleRoutineExercise(id, 'EIeI8Vf');
    return id;
  };

  test('setPlannedSets stores the plan and syncs the working-set count', async () => {
    const id = await setup();
    store.getState().setPlannedSets(id, 'EIeI8Vf', [
      new PlannedSet(10, null, SetKind.warmup),
      new PlannedSet(8, 60),
      new PlannedSet(8, 60),
      new PlannedSet(6, 65),
    ]);
    const r = store.getState().data!.collections.routines[0]!;
    expect(r.plan['EIeI8Vf']).toHaveLength(4);
    expect(r.sets['EIeI8Vf']).toBe(3); // warm-up excluded
    expect(routineSets(r, 'EIeI8Vf')).toBe(3);
  });

  test('an empty list clears the plan', async () => {
    const id = await setup();
    store.getState().setPlannedSets(id, 'EIeI8Vf', [new PlannedSet(8, 60)]);
    expect(store.getState().data!.collections.routines[0]!.plan['EIeI8Vf']).toBeDefined();
    store.getState().setPlannedSets(id, 'EIeI8Vf', []);
    expect(store.getState().data!.collections.routines[0]!.plan['EIeI8Vf']).toBeUndefined();
  });

  test('a plan survives a save/load round trip', async () => {
    const id = await setup();
    store.getState().setPlannedSets(id, 'EIeI8Vf', [new PlannedSet(8, 62.5, SetKind.normal)]);
    const doc = saveGymData(store.getState().rawDoc, store.getState().data!);
    const back = loadGymData(doc);
    const p = back.collections.routines[0]!.plan['EIeI8Vf']!;
    expect(p).toHaveLength(1);
    expect(p[0]!.reps).toBe(8);
    expect(p[0]!.weightKg).toBe(62.5);
  });

  test('copyWith autoWeight clears the weight back to Auto', () => {
    const p = new PlannedSet(8, 60);
    expect(p.copyWith({ reps: 10 }).weightKg).toBe(60);
    expect(p.copyWith({ autoWeight: true }).weightKg).toBeNull();
    expect(p.copyWith({ autoWeight: true }).reps).toBe(8);
  });

  test('setRoutineRest stores and clears a per-exercise override', async () => {
    const id = await setup();
    store.getState().setRoutineRest(id, 'EIeI8Vf', 120);
    expect(store.getState().data!.collections.routines[0]!.rest['EIeI8Vf']).toBe(120);
    store.getState().setRoutineRest(id, 'EIeI8Vf', null);
    expect(store.getState().data!.collections.routines[0]!.rest['EIeI8Vf']).toBeUndefined();
  });
});

describe('supersets', () => {
  const link = (flags: boolean[]): Array<{ linkedNext: boolean }> =>
    flags.map((linkedNext) => ({ linkedNext }));

  test('chainAt groups the linked run around an index', () => {
    // A-B linked, C alone, D-E linked
    const ex = link([true, false, false, true, false]);
    expect(chainAt(ex, 0)).toEqual([0, 1]);
    expect(chainAt(ex, 1)).toEqual([0, 1]);
    expect(chainAt(ex, 2)).toEqual([2]);
    expect(chainAt(ex, 3)).toEqual([3, 4]);
    expect(chainAt(ex, 4)).toEqual([3, 4]);
  });

  test('a run of three links into one group', () => {
    const ex = link([true, true, false]);
    expect(chainAt(ex, 1)).toEqual([0, 1, 2]);
    expect(inSuperset(ex, 1)).toBe(true);
  });

  test('an out-of-range index yields nothing', () => {
    expect(chainAt(link([false]), 5)).toEqual([]);
    expect(inSuperset(link([false]), 0)).toBe(false);
  });

  test('toggleChain flips the routine link both ways', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const id = store.getState().createRoutine('Pull');
    store.getState().toggleRoutineExercise(id, 'EIeI8Vf');
    store.getState().toggleChain(id, 'EIeI8Vf');
    expect(store.getState().data!.collections.routines[0]!.chained.has('EIeI8Vf')).toBe(true);
    store.getState().toggleChain(id, 'EIeI8Vf');
    expect(store.getState().data!.collections.routines[0]!.chained.has('EIeI8Vf')).toBe(false);
  });

  test('ticking a set inside a superset jumps to the partner, not to rest', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    store.getState().startSession(['EIeI8Vf', 'SpYC0Kp']);
    const live = () => store.getState().data!.collections.live!;
    live().exercises[0]!.linkedNext = true; // make them a superset

    expect(live().currentIndex).toBe(0);
    store.getState().toggleSet(0, 0);
    expect(live().currentIndex).toBe(1); // straight to the partner
    expect(live().restRemaining).toBeNull(); // and no rest yet

    store.getState().toggleSet(1, 0);
    // round over: rest starts and we come back to whatever still has work
    expect(live().restRemaining).not.toBeNull();
    expect([0, 1]).toContain(live().currentIndex);
  });
});

describe('start flow (routine scheduling)', () => {
  const withPlan = async (doc: Record<string, unknown>): Promise<void> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true, ...doc })));
  };

  test('routinesOn resolves the weekday plan, Sunday included', async () => {
    await withPlan({
      routines: [{ id: 'r1', n: 'Push', ex: ['EIeI8Vf'] }],
      weeklyPlan: { '7': 'r1' },
    });
    const data = store.getState().data!;
    const sunday = new Date(2026, 10, 15); // a Sunday
    expect(routinesOn(data, sunday).map((r) => r.id)).toEqual(['r1']);
    const monday = new Date(2026, 10, 16);
    expect(routinesOn(data, monday)).toEqual([]);
  });

  test('a plan id with no routine behind it is skipped', async () => {
    await withPlan({ routines: [], weeklyPlan: { '1': 'ghost' } });
    const monday = new Date(2026, 10, 16);
    expect(routinesOn(store.getState().data!, monday)).toEqual([]);
    expect(routineOn(store.getState().data!, monday)).toBeNull();
  });

  test('routineOn offers the pending routine, and the last one once it is done', async () => {
    const monday = new Date(2026, 10, 16);
    await withPlan({
      routines: [{ id: 'r1', n: 'Push', ex: ['EIeI8Vf'] }],
      weeklyPlan: { '1': 'r1' },
    });
    expect(routineOn(store.getState().data!, monday)?.id).toBe('r1');

    await withPlan({
      routines: [{ id: 'r1', n: 'Push', ex: ['EIeI8Vf'] }],
      weeklyPlan: { '1': 'r1' },
      sessions: [
        {
          d: '2026-11-16T10:00:00.000',
          dur: 1800,
          r: 'r1',
          ex: [{ id: 'EIeI8Vf', n: 'Barbell Bench Press', p: 'chest', s: [{ r: 8, w: 60 }] }],
        },
      ],
    });
    // already logged today → nothing pending, so it falls back to the last planned one
    expect(pendingRoutinesOn(store.getState().data!, monday)).toEqual([]);
    expect(routineOn(store.getState().data!, monday)?.id).toBe('r1');
  });

  test('startWorkout and startPicking open Train on different halves', async () => {
    await withPlan({});
    store.getState().startWorkout();
    expect(store.getState().route).toBe('train');
    expect(store.getState().trainStep).toBe('select');

    store.getState().popRoute('home');
    store.getState().startPicking();
    expect(store.getState().route).toBe('train');
    expect(store.getState().trainStep).toBe('review');
  });

  test('routineGroups keeps first-seen order and skips ungrouped', async () => {
    await withPlan({
      routines: [
        { id: 'a', n: 'A', ex: ['EIeI8Vf'], g: 'Block 2' },
        { id: 'b', n: 'B', ex: ['EIeI8Vf'] },
        { id: 'c', n: 'C', ex: ['EIeI8Vf'], g: 'Block 1' },
        { id: 'd', n: 'D', ex: ['EIeI8Vf'], g: 'Block 2' },
      ],
    });
    const data = store.getState().data!;
    expect(routineGroups(data)).toEqual(['Block 2', 'Block 1']);
    expect(routinesInGroup(data, 'Block 2').map((r) => r.id)).toEqual(['a', 'd']);
    expect(routinesInGroup(data, '').map((r) => r.id)).toEqual(['b']);
  });
});

describe('program templates', () => {
  const fresh2 = async (doc: Record<string, unknown> = {}): Promise<void> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true, ...doc })));
  };

  test('applying Push Pull Legs builds three grouped routines and schedules them', async () => {
    await fresh2();
    const ppl = kProgramTemplates.find((t) => t.id === 'ppl')!;
    const made = store.getState().applyTemplate(ppl);
    expect(made).toBe(3);

    const data = store.getState().data!;
    const rs = data.collections.routines;
    expect(rs.map((r) => r.name)).toEqual(['Push', 'Pull', 'Legs']);
    expect(rs.every((r) => r.group === 'Push Pull Legs')).toBe(true);
    expect(rs.every((r) => r.exerciseIds.length > 0)).toBe(true);
    // the week was empty, so the template's days get scheduled
    expect(data.settings.weeklyPlan[1]).toBe(rs[0]!.id);
    expect(data.settings.weeklyPlan[3]).toBe(rs[1]!.id);
    expect(data.settings.weeklyPlan[5]).toBe(rs[2]!.id);
  });

  test('a template keeps its per-exercise set counts', async () => {
    await fresh2();
    const ppl = kProgramTemplates.find((t) => t.id === 'ppl')!;
    store.getState().applyTemplate(ppl);
    const push = store.getState().data!.collections.routines[0]!;
    // Barbell Bench Press is specified at 4 sets
    const bench = push.exerciseIds[0]!;
    expect(routineSets(push, bench)).toBe(4);
  });

  test('identical days share one routine instead of duplicating', async () => {
    await fresh2();
    const full = kProgramTemplates.find((t) => t.id === 'fullbody')!;
    const made = store.getState().applyTemplate(full);
    // three identical Full Body days collapse into one routine...
    expect(made).toBe(1);
    const data = store.getState().data!;
    expect(data.collections.routines).toHaveLength(1);
    // ...scheduled on all three of its weekdays
    const id = data.collections.routines[0]!.id;
    expect([data.settings.weeklyPlan[1], data.settings.weeklyPlan[3], data.settings.weeklyPlan[5]]).toEqual([id, id, id]);
  });

  test('an existing week plan is left alone', async () => {
    await fresh2({
      routines: [{ id: 'mine', n: 'Mine', ex: ['EIeI8Vf'] }],
      weeklyPlan: { '1': 'mine' },
    });
    store.getState().applyTemplate(kProgramTemplates.find((t) => t.id === 'ppl')!);
    expect(store.getState().data!.settings.weeklyPlan[1]).toBe('mine');
  });
});

describe('custom exercises', () => {
  const fresh3 = async (): Promise<void> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
  };

  test('adding one puts it in the library and returns its id', async () => {
    await fresh3();
    const id = store.getState().addCustomExercise({
      name: '  Sled Push  ',
      primary: 'quads',
      equipment: 'Machine',
      difficulty: 'Intermediate',
    });
    expect(id).not.toBe('');
    const data = store.getState().data!;
    expect(data.collections.custom).toHaveLength(1);
    expect(data.collections.custom[0]!.name).toBe('Sled Push'); // trimmed
    expect(allExercises(data).some((e) => e.id === id)).toBe(true);
  });

  test('a blank name is refused', async () => {
    await fresh3();
    expect(
      store.getState().addCustomExercise({ name: '   ', primary: 'quads', equipment: 'Machine', difficulty: 'Beginner' }),
    ).toBe('');
    expect(store.getState().data!.collections.custom).toHaveLength(0);
  });

  test('steps lose their bullets and blanks, Dart _cleanSteps style', async () => {
    await fresh3();
    const id = store.getState().addCustomExercise({
      name: 'Sled Push',
      primary: 'quads',
      equipment: 'Machine',
      difficulty: 'Beginner',
      steps: ['1. Load the sled', '', '- Drive through the legs', '  • Keep it low  ', '   '],
    });
    const ex = store.getState().data!.collections.custom.find((e) => e.id === id)!;
    expect(ex.steps).toEqual(['Load the sled', 'Drive through the legs', 'Keep it low']);
  });

  test('the primary muscle is never also a secondary, and dupes drop out', async () => {
    await fresh3();
    const id = store.getState().addCustomExercise({
      name: 'Sled Push',
      primary: 'quads',
      equipment: 'Machine',
      difficulty: 'Beginner',
      secondary: ['quads', 'glutes', 'glutes', 'notamuscle'],
    });
    const ex = store.getState().data!.collections.custom.find((e) => e.id === id)!;
    expect(ex.secondary).toEqual(['glutes']);
  });

  test('editing keeps the id and updating survives a round trip', async () => {
    await fresh3();
    const id = store.getState().addCustomExercise({
      name: 'Sled Push',
      primary: 'quads',
      equipment: 'Machine',
      difficulty: 'Beginner',
    });
    store.getState().updateCustomExercise(id, {
      name: 'Heavy Sled Push',
      primary: 'glutes',
      equipment: 'Machine',
      difficulty: 'Advanced',
    });
    const doc = saveGymData(store.getState().rawDoc, store.getState().data!);
    const back = loadGymData(doc);
    expect(back.collections.custom).toHaveLength(1);
    expect(back.collections.custom[0]!.id).toBe(id);
    expect(back.collections.custom[0]!.name).toBe('Heavy Sled Push');
    expect(back.collections.custom[0]!.primary).toBe('glutes');
  });

  test('deleting removes it from the library again', async () => {
    await fresh3();
    const id = store.getState().addCustomExercise({
      name: 'Sled Push',
      primary: 'quads',
      equipment: 'Machine',
      difficulty: 'Beginner',
    });
    store.getState().deleteCustomExercise(id);
    expect(store.getState().data!.collections.custom).toHaveLength(0);
    expect(allExercises(store.getState().data!).some((e) => e.id === id)).toBe(false);
  });

  test('two added in the same millisecond still get different ids', async () => {
    await fresh3();
    const base = { primary: 'quads', equipment: 'Machine', difficulty: 'Beginner' };
    const a = store.getState().addCustomExercise({ ...base, name: 'A' });
    const b = store.getState().addCustomExercise({ ...base, name: 'B' });
    expect(a).not.toBe(b);
  });
});

describe('routine reorder and colour', () => {
  const build = async (): Promise<string> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const id = store.getState().createRoutine('Push');
    for (const ex of ['EIeI8Vf', 'SpYC0Kp', '3TZduzM']) store.getState().toggleRoutineExercise(id, ex);
    return id;
  };
  const order = (): string[] => store.getState().data!.collections.routines[0]!.exerciseIds;

  test('moving an exercise up swaps it with the one above', async () => {
    const id = await build();
    expect(order()).toEqual(['EIeI8Vf', 'SpYC0Kp', '3TZduzM']);
    store.getState().reorderRoutineExercise(id, 1, 0);
    expect(order()).toEqual(['SpYC0Kp', 'EIeI8Vf', '3TZduzM']);
  });

  test('moving down uses Dart’s insert-before index', async () => {
    const id = await build();
    // the arrow passes idx + 2, which Dart turns into "one place lower"
    store.getState().reorderRoutineExercise(id, 0, 2);
    expect(order()).toEqual(['SpYC0Kp', 'EIeI8Vf', '3TZduzM']);
  });

  test('moving the first to the end and back round-trips', async () => {
    const id = await build();
    store.getState().reorderRoutineExercise(id, 0, 3);
    expect(order()).toEqual(['SpYC0Kp', '3TZduzM', 'EIeI8Vf']);
    store.getState().reorderRoutineExercise(id, 2, 0);
    expect(order()).toEqual(['EIeI8Vf', 'SpYC0Kp', '3TZduzM']);
  });

  test('an out-of-range source is ignored', async () => {
    const id = await build();
    store.getState().reorderRoutineExercise(id, 9, 0);
    store.getState().reorderRoutineExercise(id, -1, 0);
    expect(order()).toEqual(['EIeI8Vf', 'SpYC0Kp', '3TZduzM']);
  });

  test('an unpicked routine still gets a stable colour from its id', async () => {
    const id = await build();
    const r = store.getState().data!.collections.routines[0]!;
    expect(r.color).toBe(-1);
    const hue = folderHue(r);
    expect(kFolderHues).toContain(hue);
    expect(folderHue(r)).toBe(hue); // stable across calls

    store.getState().setRoutineColor(id, 3);
    expect(folderHue(store.getState().data!.collections.routines[0]!)).toBe(kFolderHues[3]);
  });

  test('setRoutineGroup trims and survives a save/load', async () => {
    const id = await build();
    store.getState().setRoutineGroup(id, '  Block A  ');
    const doc = saveGymData(store.getState().rawDoc, store.getState().data!);
    expect(loadGymData(doc).collections.routines[0]!.group).toBe('Block A');
  });
});

describe('earning awards', () => {
  const fresh4 = async (doc: Record<string, unknown> = {}): Promise<void> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {}, pendingAwards: [] });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify(doc)));
  };

  test('finishing onboarding records First step and queues it', async () => {
    await fresh4();
    expect(store.getState().data!.settings.awards[AwardId.firstStep]).toBeUndefined();
    store.getState().completeOnboarding();
    expect(store.getState().data!.settings.awards[AwardId.firstStep]).toBeInstanceOf(Date);
    expect(store.getState().nextCelebration()).toBe(AwardId.firstStep);
  });

  test('celebrationShown marks it seen and moves to the next', async () => {
    await fresh4();
    store.getState().completeOnboarding();
    store.getState().createRoutine('Push'); // earns First routine too
    const queued = [...store.getState().pendingAwards];
    expect(queued.length).toBeGreaterThanOrEqual(2);

    store.getState().celebrationShown();
    expect(store.getState().data!.settings.awardsSeen).toContain(queued[0]);
    expect(store.getState().nextCelebration()).toBe(queued[1]);
  });

  test('an award is only ever recorded once', async () => {
    await fresh4();
    store.getState().completeOnboarding();
    const first = store.getState().data!.settings.awards[AwardId.firstStep];
    store.getState().refreshAwards();
    store.getState().refreshAwards();
    expect(store.getState().data!.settings.awards[AwardId.firstStep]).toBe(first);
  });

  test('with gamification off nothing is queued, just silently marked seen', async () => {
    await fresh4({ gamify: false });
    store.getState().completeOnboarding();
    expect(store.getState().data!.settings.awards[AwardId.firstStep]).toBeInstanceOf(Date);
    expect(store.getState().pendingAwards).toEqual([]);
    expect(store.getState().nextCelebration()).toBeNull();
    expect(store.getState().data!.settings.awardsSeen).toContain(AwardId.firstStep);
  });

  test('loading a doc with earned-but-unseen awards queues them', async () => {
    await fresh4({
      onboarded: true,
      awards: { [AwardId.firstStep]: '2026-11-01T10:00:00.000' },
      awardsSeen: [],
    });
    expect(store.getState().pendingAwards).toContain(AwardId.firstStep);
  });

  test('awards already seen are not re-queued on load', async () => {
    await fresh4({
      onboarded: true,
      awards: { [AwardId.firstStep]: '2026-11-01T10:00:00.000' },
      awardsSeen: [AwardId.firstStep],
    });
    expect(store.getState().pendingAwards).not.toContain(AwardId.firstStep);
  });

  test('the earn date survives a save/load round trip', async () => {
    await fresh4();
    store.getState().completeOnboarding();
    const doc = saveGymData(store.getState().rawDoc, store.getState().data!);
    const back = loadGymData(doc);
    expect(back.settings.awards[AwardId.firstStep]).toBeInstanceOf(Date);
  });
});

describe('library filters', () => {
  const data = (): GymData => loadGymData({ onboarded: true });

  test('no-gear keeps only bodyweight work that needs no kit', () => {
    const d = data();
    const all = filteredExercises(d, {});
    const noGear = filteredExercises(d, { noGearOnly: true });
    expect(noGear.length).toBeGreaterThan(0);
    expect(noGear.length).toBeLessThan(all.length);
    expect(noGear.every((e) => e.equipment === 'Bodyweight')).toBe(true);
  });

  test('mine-only is empty until you add one, then holds just yours', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    expect(filteredExercises(store.getState().data!, { mineOnly: true })).toEqual([]);

    const id = store.getState().addCustomExercise({
      name: 'Sled Push',
      primary: 'quads',
      equipment: 'Machine',
      difficulty: 'Beginner',
    });
    const mine = filteredExercises(store.getState().data!, { mineOnly: true });
    expect(mine).toHaveLength(1);
    expect(mine[0]!.id).toBe(id);
  });

  test('a kind filter narrows to that bucket', () => {
    const cardio = filteredExercises(data(), { kind: 'cardio' });
    expect(cardio.length).toBeGreaterThan(0);
    expect(cardio.every((e) => kindOf(e) === 'cardio')).toBe(true);
  });

  test('an active place limits the list to its gear plus your own exercises', () => {
    const d = loadGymData({
      onboarded: true,
      places: [{ id: 'p1', n: 'Home', e: ['Bodyweight', 'Dumbbell'] }],
      place: 'p1',
    });
    const here = filteredExercises(d, { placeOnly: true });
    expect(here.length).toBeGreaterThan(0);
    expect(here.every((e) => e.equipment === 'Bodyweight' || e.equipment === 'Dumbbell')).toBe(true);
    // without the flag the whole catalog is still there
    expect(filteredExercises(d, {}).length).toBeGreaterThan(here.length);
  });

  test('no active place means everything fits', () => {
    const d = data();
    expect(filteredExercises(d, { placeOnly: true }).length).toBe(filteredExercises(d, {}).length);
  });

  test('picking equipment clears the no-gear flag, as Dart does', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    store.getState().toggleNoGearFilter();
    expect(store.getState().exNoGearOnly).toBe(true);
    store.getState().setEquipmentFilter('Barbell');
    expect(store.getState().exNoGearOnly).toBe(false);
    expect(store.getState().exEquipment).toBe('Barbell');
  });

  test('clearExFilters resets every one of them', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const g = store.getState();
    g.setMuscleFilter('chest');
    g.setDifficultyFilter('Beginner');
    g.setKindFilter('cardio');
    g.toggleFavouritesFilter();
    g.toggleMineFilter();
    g.toggleArchivedFilter();
    g.setExSearch('bench');
    g.clearExFilters();
    const st = store.getState();
    expect([st.exSearch, st.exMuscle, st.exEquipment, st.exDifficulty, st.exKind]).toEqual(['', null, null, null, null]);
    expect([st.exFavouritesOnly, st.exArchivedOnly, st.exNoGearOnly, st.exMineOnly]).toEqual([false, false, false, false]);
  });
});

describe('merging an exercise', () => {
  const setup = async (): Promise<string> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    return store.getState().addCustomExercise({
      name: 'My Bench',
      primary: 'chest',
      equipment: 'Barbell',
      difficulty: 'Intermediate',
    });
  };
  const logged = (): LoggedSession[] => store.getState().data!.collections.sessions;

  const sessionWith = (entries: Array<[string, string, number]>): Json => ({
    d: '2026-11-10T10:00:00.000',
    dur: 1800,
    ex: entries.map(([id, name, sets]) => ({
      id,
      n: name,
      p: 'chest',
      s: Array.from({ length: sets }, () => ({ r: 8, w: 60 })),
    })),
  });

  test('history moves across and the custom exercise stays in the library', async () => {
    const mine = await setup();
    store.setState({
      data: {
        ...store.getState().data!,
        collections: {
          ...store.getState().data!.collections,
          sessions: loadGymData({ sessions: [sessionWith([[mine, 'My Bench', 3]])] }).collections.sessions,
        },
      },
    });

    expect(store.getState().mergeExerciseInto(mine, 'EIeI8Vf')).toBe(true);
    const ex = logged()[0]!.exercises;
    expect(ex).toHaveLength(1);
    expect(ex[0]!.id).toBe('EIeI8Vf');
    expect(ex[0]!.sets).toHaveLength(3); // the sets came with it
    // Dart keeps the custom exercise itself
    expect(store.getState().data!.collections.custom.some((e) => e.id === mine)).toBe(true);
  });

  test('when both are in one session the sets join and the duplicate goes', async () => {
    const mine = await setup();
    store.setState({
      data: {
        ...store.getState().data!,
        collections: {
          ...store.getState().data!.collections,
          sessions: loadGymData({
            sessions: [sessionWith([['EIeI8Vf', 'Barbell Bench Press', 2], [mine, 'My Bench', 3]])],
          }).collections.sessions,
        },
      },
    });

    store.getState().mergeExerciseInto(mine, 'EIeI8Vf');
    const ex = logged()[0]!.exercises;
    expect(ex).toHaveLength(1);
    expect(ex[0]!.id).toBe('EIeI8Vf');
    expect(ex[0]!.sets).toHaveLength(5); // 2 + 3
  });

  test('weights history never lands on a cardio exercise', async () => {
    await setup();
    const run = store.getState().addCustomExercise({
      name: 'My Jog',
      primary: 'quads',
      equipment: 'Bodyweight',
      difficulty: 'Beginner',
      mode: 'cardio',
    });
    // Dart's last guard: modeOf must match on both sides.
    expect(store.getState().mergeExerciseInto(run, 'EIeI8Vf')).toBe(false);
    // ...and the picker never offers a mismatched target in the first place.
    const targets = mergeTargets(store.getState().data!, run);
    expect(targets.some((e) => e.id === 'EIeI8Vf')).toBe(false);
    expect(targets.every((e) => modeOf(store.getState().data!, e.id) === 'cardio')).toBe(true);
    expect(targets.some((e) => e.id === run)).toBe(false);
  });

  test('a built-in cannot be merged away, and nothing merges into itself', async () => {
    const mine = await setup();
    expect(store.getState().mergeExerciseInto('EIeI8Vf', 'SpYC0Kp')).toBe(false);
    expect(store.getState().mergeExerciseInto(mine, mine)).toBe(false);
    expect(store.getState().mergeExerciseInto(mine, 'notarealid')).toBe(false);
  });

  test('sessions that never had the exercise are left alone', async () => {
    const mine = await setup();
    store.setState({
      data: {
        ...store.getState().data!,
        collections: {
          ...store.getState().data!.collections,
          sessions: loadGymData({ sessions: [sessionWith([['SpYC0Kp', 'Dumbbell Bench Press', 4]])] }).collections.sessions,
        },
      },
    });
    store.getState().mergeExerciseInto(mine, 'EIeI8Vf');
    const ex = logged()[0]!.exercises;
    expect(ex).toHaveLength(1);
    expect(ex[0]!.id).toBe('SpYC0Kp');
    expect(ex[0]!.sets).toHaveLength(4);
  });
});

describe('editing what you already logged', () => {
  const seed = async (): Promise<void> => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const loaded = loadGymData({
      sessions: [
        {
          d: '2026-11-10T10:00:00.000', dur: 3600,
          ex: [
            { id: 'EIeI8Vf', n: 'Bench', p: 'chest', s: [{ r: 8, w: 80 }, { r: 8, w: 80 }] },
            { id: 'SpYC0Kp', n: 'DB Bench', p: 'chest', s: [{ r: 10, w: 30 }] },
          ],
        },
      ],
    });
    const d = store.getState().data!;
    store.setState({
      data: { ...d, collections: { ...d.collections, sessions: loaded.collections.sessions } },
    });
  };
  const only = (): LoggedSession => store.getState().data!.collections.sessions[0]!;

  test('a mistyped rep count can be fixed', async () => {
    await seed();
    store.getState().bumpLoggedReps(only(), 0, 0, 2);
    expect(only().exercises[0]!.sets[0]!.reps).toBe(10);
    store.getState().setLoggedReps(only(), 0, 0, 5);
    expect(only().exercises[0]!.sets[0]!.reps).toBe(5);
    // clamped, as Dart does
    store.getState().setLoggedReps(only(), 0, 0, -4);
    expect(only().exercises[0]!.sets[0]!.reps).toBe(0);
  });

  test('weight steps in display units and snaps to the step', async () => {
    await seed();
    store.getState().bumpLoggedWeight(only(), 0, 0, 1);
    expect(only().exercises[0]!.sets[0]!.weight).toBe(82.5);
    store.getState().bumpLoggedWeight(only(), 0, 0, -1);
    expect(only().exercises[0]!.sets[0]!.weight).toBe(80);
  });

  test('a set can be added (repeating the last) and removed', async () => {
    await seed();
    store.getState().addLoggedSet(only(), 0);
    expect(only().exercises[0]!.sets).toHaveLength(3);
    expect(only().exercises[0]!.sets[2]!.weight).toBe(80);
    store.getState().removeLoggedSet(only(), 0, 2);
    expect(only().exercises[0]!.sets).toHaveLength(2);
  });

  test('emptying an exercise of sets removes the exercise', async () => {
    await seed();
    store.getState().removeLoggedSet(only(), 1, 0);
    expect(only().exercises).toHaveLength(1);
    expect(only().exercises[0]!.id).toBe('EIeI8Vf');
  });

  test('deleting the last exercise deletes the workout', async () => {
    await seed();
    store.getState().deleteLoggedExercise(only(), 1);
    store.getState().deleteLoggedExercise(store.getState().data!.collections.sessions[0]!, 0);
    expect(store.getState().data!.collections.sessions).toHaveLength(0);
  });

  test('the duration can be corrected, and a no-op is ignored', async () => {
    await seed();
    store.getState().setSessionDuration(only(), 2700);
    expect(only().durationSec).toBe(2700);
    store.getState().setSessionDuration(only(), -1);
    expect(only().durationSec).toBe(2700);
  });

  test('deleting a workout removes it outright', async () => {
    await seed();
    store.getState().deleteSession(only());
    expect(store.getState().data!.collections.sessions).toHaveLength(0);
  });
});
