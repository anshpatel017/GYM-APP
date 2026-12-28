import { allExercises, isRepsOnly, modeOf, suggests, warmsUp } from '../src/catalog/library';
import { loadGymData, type GymData } from '../src/persistence/gymData';
import { LoggedExercise, LoggedSession, LoggedSet, SetKind } from '../src/models/workout';
import { exerciseHistory, exerciseRecord } from '../src/stats/stats';
import { Units } from '../src/utils/units';
import { loggedSetLabel, recordDetail, recordLabel, setsSummary, shortDate, shortDateYear } from '../src/utils/format';

const kg = new Units({ units: 'kg', stepKg: 2.5, stepLb: 5 });

function bench(date: Date, sets: LoggedSet[]): LoggedSession {
  return new LoggedSession(date, 3600, [new LoggedExercise('EIeI8Vf', 'Barbell Bench Press', 'chest', sets)]);
}

describe('exercise history & record', () => {
  const sessions = [
    bench(new Date(2026, 9, 1), [new LoggedSet(5, 60), new LoggedSet(5, 62.5)]),
    bench(new Date(2026, 9, 8), [new LoggedSet(3, 70)]),
  ];

  test('history is newest-first', () => {
    const h = exerciseHistory(sessions, 'EIeI8Vf');
    expect(h).toHaveLength(2);
    expect(h[0]?.date.getDate()).toBe(8);
    expect(h[1]?.date.getDate()).toBe(1);
  });

  test('record aggregates all working sets', () => {
    const r = exerciseRecord(sessions, 'EIeI8Vf');
    expect(r?.best).toBe(70);
    expect(r?.oneRm).toBeCloseTo(77, 6); // 70 * (1 + 3/30)
    expect(recordLabel(r!, kg)).toBe('70 kg');
    expect(recordDetail(r!, kg)).toBe('Est. 1RM 77 kg');
  });

  test('no history → null record', () => {
    expect(exerciseRecord([], 'EIeI8Vf')).toBeNull();
    expect(exerciseHistory([], 'EIeI8Vf')).toEqual([]);
  });

  test('reps-only record', () => {
    const r = exerciseRecord([bench(new Date(2026, 9, 1), [new LoggedSet(8, 0)])], 'EIeI8Vf');
    expect(recordLabel(r!, kg)).toBe('8 reps');
    expect(recordDetail(r!, kg)).toBe('Best set');
  });
});

describe('set formatting', () => {
  test('weight × reps, time, and distance labels', () => {
    expect(loggedSetLabel(new LoggedSet(5, 60), kg)).toBe('60×5');
    expect(loggedSetLabel(new LoggedSet(0, 0, SetKind.normal, null, 30), kg)).toBe('0:30');
    expect(loggedSetLabel(new LoggedSet(0, 40, SetKind.normal, null, 30), kg)).toBe('40 × 0:30');
    expect(loggedSetLabel(new LoggedSet(0, 0, SetKind.normal, null, null, 5), kg)).toBe('5 km');
    expect(loggedSetLabel(new LoggedSet(0, 0, SetKind.normal, null, 90, 5), kg)).toBe('5 km · 1:30');
  });

  test('setsSummary joins with ·', () => {
    expect(setsSummary([new LoggedSet(5, 60), new LoggedSet(5, 62.5)], kg)).toBe('60×5 · 62.5×5');
  });

  test('shortDate matches Dart DateFormat.MMMd — day and month, no year', () => {
    expect(shortDate(new Date(2026, 9, 20))).toBe('Oct 20');
  });

  test('shortDateYear is the yMMMd form', () => {
    expect(shortDateYear(new Date(2026, 9, 20))).toBe('Oct 20, 2026');
  });
});

describe('the exercise settings rows', () => {
  const blank = (): GymData => loadGymData({});

  const withSets = (id: string, sets: LoggedSet[]): GymData => {
    const d = blank();
    return {
      ...d,
      collections: {
        ...d.collections,
        sessions: [new LoggedSession(new Date(2026, 10, 1), 1800, [new LoggedExercise(id, 'x', 'chest', sets)])],
      },
    };
  };

  const pushUp = 'I4hDWkc'; // Push-up, Bodyweight
  const barbell = 'EIeI8Vf'; // Barbell Bench Press
  const dumbbell = 'SpYC0Kp'; // Dumbbell Bench Press

  test('modeOf: the catalog first, then your override, which can also mean weights', () => {
    const d = blank();
    expect(modeOf(d, barbell)).toBe('');
    const timed = { ...d, settings: { ...d.settings, modeOverride: { [barbell]: 'time' } } };
    expect(modeOf(timed, barbell)).toBe('time');
    // Dart stores 'weight' to mean "reps & weight", which reads back as ''.
    const forced = { ...d, settings: { ...d.settings, modeOverride: { [pushUp]: 'weight' } } };
    expect(modeOf(forced, pushUp)).toBe('');
  });

  test('isRepsOnly: inferred for bare bodyweight, until you log a weight', () => {
    expect(isRepsOnly(blank(), pushUp)).toBe(true);
    expect(isRepsOnly(blank(), barbell)).toBe(false); // a barbell always has a weight
    // One loaded set in your history and the inference flips off.
    expect(isRepsOnly(withSets(pushUp, [new LoggedSet(10, 0), new LoggedSet(8, 10)]), pushUp)).toBe(false);
    expect(isRepsOnly(withSets(pushUp, [new LoggedSet(10, 0)]), pushUp)).toBe(true);
  });

  test('isRepsOnly: a hold is bare unless the gear loads it', () => {
    const d = blank();
    const timed = (id: string): GymData => ({
      ...d,
      settings: { ...d.settings, modeOverride: { [id]: 'time' } },
    });
    // A bodyweight hold is bare; a Dumbbell one is loaded, so it keeps weight.
    expect(isRepsOnly(timed(pushUp), pushUp)).toBe(true);
    expect(allExercises(d).find((e) => e.id === dumbbell)?.equipment).toBe('Dumbbell');
    expect(isRepsOnly(timed(dumbbell), dumbbell)).toBe(false);
  });

  test('your explicit choice outranks the inference, both ways', () => {
    const d = blank();
    const on = { ...d, settings: { ...d.settings, repsOnly: [barbell] } };
    expect(isRepsOnly(on, barbell)).toBe(true);
    // Dart keeps a separate "off" list so a bodyweight exercise can stay loaded.
    const off = { ...d, settings: { ...d.settings, repsOnlyOff: [pushUp] } };
    expect(isRepsOnly(off, pushUp)).toBe(false);
  });

  test('suggests and warmsUp read their own lists', () => {
    const d = blank();
    expect(suggests(d, barbell)).toBe(true);
    expect(suggests({ ...d, settings: { ...d.settings, noSuggest: [barbell] } }, barbell)).toBe(false);
    expect(warmsUp(d, barbell)).toBe(false);
    expect(warmsUp({ ...d, settings: { ...d.settings, autoWarmup: [barbell] } }, barbell)).toBe(true);
  });
});
