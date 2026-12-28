import {
  encodePlan,
  parsePlan,
  plannedSetsFromItem,
  previewPlan,
  resolvePlanItemExercise,
} from '../src/services/planShare';
import { SetKind } from '../src/models/workout';

describe('parsePlan (JSON)', () => {
  const plan = {
    program: 'Upper Lower',
    unit: 'kg',
    routines: [
      {
        name: 'Upper A',
        days: ['Monday', 'Thursday'],
        exercises: [
          { name: 'Barbell Bench Press', sets: 4, reps: 8, weight: 60, rest: 120, plan: [{ type: 'warmup', reps: 10, weight: 30 }] },
          { name: 'Barbell Bent Over Row', sets: 4, reps: 8, superset: true },
          { name: 'Dumbbell Biceps Curl', sets: 3, reps: 12 },
        ],
      },
    ],
  };

  test('reads routine, days, group, items and set plans', () => {
    const out = parsePlan(JSON.stringify(plan));
    expect(out).toHaveLength(1);
    const r = out[0];
    expect(r?.name).toBe('Upper A');
    expect(r?.group).toBe('Upper Lower');
    expect(r?.days).toEqual([1, 4]);
    expect(r?.items).toHaveLength(3);
    const bench = r?.items[0];
    expect(bench).toMatchObject({ name: 'Barbell Bench Press', sets: 4, reps: 8, weightKg: 60, restSec: 120 });
    expect(bench?.plan[0]).toMatchObject({ kind: SetKind.warmup, reps: 10, weightKg: 30 });
    expect(r?.items[1]?.superset).toBe(true);
  });

  test('fenced ```json``` and embedded objects are recovered', () => {
    const wrapped = 'Here you go:\n```json\n' + JSON.stringify(plan) + '\n```\nEnjoy!';
    expect(parsePlan(wrapped)).toHaveLength(1);
  });

  test('weeks become groups', () => {
    const weeks = {
      program: '12 weeks',
      weeks: [
        { name: 'Week 1', routines: [{ name: 'Day A', exercises: [{ name: 'Barbell Full Squat', sets: 3, reps: 8 }] }] },
        { name: 'Week 2', routines: [{ name: 'Day A', exercises: [{ name: 'Barbell Full Squat', sets: 4, reps: 8 }] }] },
      ],
    };
    const out = parsePlan(JSON.stringify(weeks));
    expect(out).toHaveLength(2);
    expect(out[0]?.group).toBe('12 weeks · Week 1');
    expect(out[1]?.group).toBe('12 weeks · Week 2');
  });

  test('lb unit converts weights to kg', () => {
    const lbPlan = { unit: 'lb', routines: [{ name: 'A', exercises: [{ name: 'Bench', weight: 100, reps: 5 }] }] };
    const w = parsePlan(JSON.stringify(lbPlan))[0]?.items[0]?.weightKg as number;
    expect(w).toBeCloseTo(100 / 2.20462, 4);
  });
});

describe('parsePlan (CSV)', () => {
  test('header-mapped rows group into routines', () => {
    const csv = ['routine,exercise,sets,reps,weight', 'Push,Bench Press,4,8,60', 'Push,Overhead Press,3,8,40'].join('\n');
    const out = parsePlan(csv);
    expect(out).toHaveLength(1);
    expect(out[0]?.name).toBe('Push');
    expect(out[0]?.items.map((i) => i.name)).toEqual(['Bench Press', 'Overhead Press']);
  });
});

describe('encodePlan', () => {
  test('pretty JSON that parses back', () => {
    const obj = { gymmane: 'plan', v: 1, routines: [] };
    const text = encodePlan(obj);
    expect(text).toContain('\n  ');
    expect(JSON.parse(text)).toEqual(obj);
  });
});

describe('plan → routine helpers', () => {
  test('plannedSetsFromItem expands to the wanted set count after explicit sets', () => {
    const parsed = parsePlan(
      JSON.stringify({ routines: [{ name: 'A', exercises: [{ name: 'Bench', sets: 3, reps: 8, weight: 60, plan: [{ type: 'warmup', reps: 10, weight: 30 }] }] }] }),
    );
    const item = parsed[0]?.items[0];
    const sets = plannedSetsFromItem(item as never);
    // 1 warm-up + 3 working (sets:3 wanted, working from explicit = 0) = 4
    expect(sets).toHaveLength(4);
    expect(sets[0]?.kind).toBe(SetKind.warmup);
    expect(sets[1]).toMatchObject({ reps: 8, weightKg: 60, kind: SetKind.normal });
  });

  test('resolvePlanItemExercise by name and by id', () => {
    const parsed = parsePlan(JSON.stringify({ routines: [{ name: 'A', exercises: [{ name: 'Barbell Bench Press' }, { id: 'ila4NZS' }] }] }));
    expect(resolvePlanItemExercise(parsed[0]?.items[0] as never)?.id).toBe('EIeI8Vf');
    expect(resolvePlanItemExercise(parsed[0]?.items[1] as never)?.id).toBe('ila4NZS');
  });

  test('previewPlan counts matches and collects misses', () => {
    const parsed = parsePlan(JSON.stringify({ routines: [{ name: 'A', exercises: [{ name: 'Barbell Bench Press' }, { name: 'Totally Fake Lift' }] }] }));
    const p = previewPlan(parsed);
    expect(p.routines).toBe(1);
    expect(p.added).toBe(1);
    expect(p.missed).toEqual(['Totally Fake Lift']);
  });
});
