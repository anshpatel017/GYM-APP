import { PlannedSet, Routine } from '../src/models/workout';
import {
  buildRoutineSession,
  chainsToNext,
  routineSets,
  routinesByLastDone,
} from '../src/state/routineLogic';
import { loadGymData } from '../src/persistence/gymData';
import { LoggedExercise, LoggedSession, LoggedSet } from '../src/models/workout';

const data = loadGymData({});

describe('routineSets', () => {
  test('explicit count, else default', () => {
    const r = new Routine('r1', 'Push', ['EIeI8Vf', 'qXTaZnJ'], { EIeI8Vf: 4 });
    expect(routineSets(r, 'EIeI8Vf')).toBe(4);
    expect(routineSets(r, 'qXTaZnJ')).toBe(3);
  });

  test('planned working-set count wins', () => {
    const r = new Routine('r1', 'Push', ['EIeI8Vf'], {}, new Set(), {
      EIeI8Vf: [new PlannedSet(5, 60), new PlannedSet(5, 60), new PlannedSet(10, 30, 1)], // 1 = warmup
    });
    expect(routineSets(r, 'EIeI8Vf')).toBe(2); // warm-up excluded
  });
});

describe('buildRoutineSession', () => {
  test('one SessionExercise per known id, with the routine set counts', () => {
    const r = new Routine('r1', 'Push', ['EIeI8Vf', 'qXTaZnJ', 'bad-id'], { EIeI8Vf: 4 });
    const s = buildRoutineSession(data, r);
    expect(s.routineId).toBe('r1');
    expect(s.exercises.map((e) => e.id)).toEqual(['EIeI8Vf', 'qXTaZnJ']);
    expect(s.exercises[0]?.sets).toHaveLength(4);
    expect(s.exercises[1]?.sets).toHaveLength(3);
  });

  test('builds sets straight from an explicit plan', () => {
    const r = new Routine('r1', 'Push', ['EIeI8Vf'], {}, new Set(), {
      EIeI8Vf: [new PlannedSet(5, 60), new PlannedSet(5, 60)],
    });
    const s = buildRoutineSession(data, r);
    expect(s.exercises[0]?.sets.map((x) => [x.reps, x.weight])).toEqual([
      [5, 60],
      [5, 60],
    ]);
  });
});

describe('chains + ordering', () => {
  test('chainsToNext only when linked and not last', () => {
    const r = new Routine('r1', 'A', ['a', 'b'], {}, new Set(['a']));
    expect(chainsToNext(r, 'a')).toBe(true);
    expect(chainsToNext(r, 'b')).toBe(false); // last, can't chain
  });

  test('routinesByLastDone puts the most recently done first', () => {
    const r1 = new Routine('r1', 'Push', ['EIeI8Vf']);
    const r2 = new Routine('r2', 'Pull', ['qXTaZnJ']);
    const sessions = [
      new LoggedSession(new Date(2026, 9, 20), 3600, [new LoggedExercise('qXTaZnJ', 'Squat', 'glutes', [new LoggedSet(5, 60)])], 'r2'),
    ];
    expect(routinesByLastDone([r1, r2], sessions).map((r) => r.id)).toEqual(['r2', 'r1']);
  });
});
