import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { planIdsOn, routinesOn } from '../src/state/routineLogic';
import { neglectedMuscles } from '../src/stats/muscleSets';
import { LoggedExercise, LoggedSession, LoggedSet } from '../src/models/workout';

/**
 * Dart assignRoutineToDay / renameGroup / deleteGroup / toggleMultiPlan, and
 * neglectedMuscles. The weekly plan could not be set from RN at all - the
 * Routines screen showed seven read-only chips where Dart has seven rows you
 * tap - and the muscle map never said which muscles were falling behind.
 */
const BENCH = 'EIeI8Vf';

beforeEach(() => {
  store.setState({ route: 'home', routeStack: [], data: loadGymData({}), rawDoc: {} });
});

function routine(name: string, group = ''): string {
  const id = store.getState().createRoutine(name);
  store.getState().toggleRoutineExercise(id, BENCH);
  if (group !== '') {
    const r = store.getState().data!.collections.routines.find((x) => x.id === id)!;
    r.group = group;
  }
  return id;
}

describe('the weekly plan', () => {
  test('a routine goes on a day and comes off again', () => {
    const id = routine('Push');
    store.getState().assignRoutineToDay(1, id);
    expect(planIdsOn(store.getState().data!, 1)).toEqual([id]);

    store.getState().assignRoutineToDay(1, null);
    expect(planIdsOn(store.getState().data!, 1)).toEqual([]);
  });

  test('assigning clears any extras that day had', () => {
    const a = routine('Push');
    const b = routine('Pull');
    store.getState().data!.settings.multiPlan = true;
    store.getState().assignRoutineToDay(2, a);
    store.getState().togglePlanDay(2, b);
    expect(planIdsOn(store.getState().data!, 2)).toHaveLength(2);

    store.getState().assignRoutineToDay(2, a);
    expect(planIdsOn(store.getState().data!, 2)).toEqual([a]);
  });

  test('multiPlan toggles', () => {
    expect(store.getState().data!.settings.multiPlan).toBe(false);
    store.getState().toggleMultiPlan();
    expect(store.getState().data!.settings.multiPlan).toBe(true);
    store.getState().toggleMultiPlan();
    expect(store.getState().data!.settings.multiPlan).toBe(false);
  });

  test('routinesOn reads back what was planned', () => {
    const id = routine('Legs');
    // Monday is Dart weekday 1; pick a date that is a Monday.
    store.getState().assignRoutineToDay(1, id);
    const monday = new Date(2026, 10, 16); // 16 Nov 2026 is a Monday
    expect(monday.getDay()).toBe(1);
    expect(routinesOn(store.getState().data!, monday).map((r) => r.id)).toEqual([id]);
  });
});

describe('groups', () => {
  test('renaming moves every routine in the folder', () => {
    routine('Push', 'Strength');
    routine('Pull', 'Strength');
    routine('Run', 'Cardio');
    store.getState().renameGroup('Strength', 'Heavy');
    const groups = store.getState().data!.collections.routines.map((r) => r.group);
    expect(groups.filter((g) => g === 'Heavy')).toHaveLength(2);
    expect(groups).toContain('Cardio');
  });

  test('an empty name ungroups them, keeping the routines', () => {
    routine('Push', 'Strength');
    store.getState().renameGroup('Strength', '');
    expect(store.getState().data!.collections.routines).toHaveLength(1);
    expect(store.getState().data!.collections.routines[0]?.group).toBe('');
  });

  test('deleting a group takes its routines off the week too', () => {
    const a = routine('Push', 'Strength');
    routine('Run', 'Cardio');
    store.getState().assignRoutineToDay(3, a);
    expect(planIdsOn(store.getState().data!, 3)).toEqual([a]);

    store.getState().deleteGroup('Strength');
    expect(store.getState().data!.collections.routines.map((r) => r.group)).toEqual(['Cardio']);
    expect(planIdsOn(store.getState().data!, 3)).toEqual([]);
  });

  test('deleting an empty or unknown group changes nothing', () => {
    routine('Push', 'Strength');
    store.getState().deleteGroup('');
    store.getState().deleteGroup('Nope');
    expect(store.getState().data!.collections.routines).toHaveLength(1);
  });
});

describe('neglectedMuscles', () => {
  test('nothing is flagged before anything is logged', () => {
    expect(neglectedMuscles([], 7)).toEqual([]);
  });

  test('a chest-only week leaves other muscles behind', () => {
    const now = new Date(2026, 10, 20);
    const sessions: LoggedSession[] = [
      new LoggedSession(now, 3600, [
        new LoggedExercise(
          BENCH,
          'Barbell Bench Press',
          'chest',
          Array.from({ length: 20 }, () => new LoggedSet(10, 60)),
        ),
      ]),
    ];
    const behind = neglectedMuscles(sessions, 7, now);
    expect(behind.length).toBeGreaterThan(0);
    expect(behind).not.toContain('chest');
    // Dart takes the three least-trained.
    expect(behind.length).toBeLessThanOrEqual(3);
  });
});
