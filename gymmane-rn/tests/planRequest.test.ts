import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { PLAN_TEMPLATE, PLAN_WEEKS_TEMPLATE, planRequestText, planSummaryText } from '../src/services/planRequest';
import { parsePlan } from '../src/services/planShare';
import { rpeOneRm, rpeTargetLoad } from '../src/utils/calculators';
import { LoggedExercise, LoggedSession, LoggedSet } from '../src/models/workout';
import { allExercises, fitsHere, isArchived } from '../src/catalog/library';

/**
 * Dart planRequestText / planSummaryText (lib/state/fit_state.dart) and
 * rpeResult (lib/state/tools_state.dart). RN copied a hardcoded English
 * prompt with no exercise list at all, so the assistant could not name
 * anything in the library; and the RPE tool stopped at the 1RM, never
 * answering what to actually load.
 */
const NOW = new Date(2026, 10, 20);

// A stand-in for the app's `t`: echoes the key with its args so the test can
// see which string went where without depending on the English wording.
function tk(key: string, args?: Record<string, string | number>): string {
  const a = args == null ? '' : Object.entries(args).map(([k, v]) => `${k}=${String(v)}`).join(',');
  return a === '' ? `[${key}]` : `[${key}:${a}]`;
}

beforeEach(() => {
  store.setState({ route: 'home', routeStack: [], data: loadGymData({}), rawDoc: {} });
});

describe('planRequestText', () => {
  test('carries the whole library you can use, one line each', () => {
    const data = store.getState().data!;
    const text = planRequestText(data, tk, 'en', NOW);
    const expected = allExercises(data).filter((e) => fitsHere(data, e) && !isArchived(data, e.id));

    // Dart's line is "Name | primary | equipment | difficulty".
    expect(text).toContain('Barbell Bench Press | chest | Barbell | Intermediate');
    const listed = text.split('\n').filter((l) => l.includes(' | '));
    expect(listed.length).toBe(expected.length);
    expect(expected.length).toBeGreaterThan(400);
  });

  test('only offers what the active place can do', () => {
    const id = store.getState().addPresetPlace('outdoors', 'Park');
    store.getState().setActivePlace(id);
    const text = planRequestText(store.getState().data!, tk, 'en', NOW);

    expect(text).toContain('GymMane · Park');
    expect(text).not.toContain('Barbell Bench Press |');
    expect(text).toContain('Push-up | chest | Bodyweight');
  });

  test('says "anywhere" with no place set', () => {
    expect(planRequestText(store.getState().data!, tk, 'en', NOW)).toContain('GymMane · [placeAll]');
  });

  test('describes you from the profile and the weekly goal', () => {
    const d = store.getState().data!;
    d.collections.profile.sex = 'female';
    d.collections.profile.age = 31;
    d.collections.profile.weeklyGoal = 5;
    const text = planRequestText(store.getState().data!, tk, 'en', NOW);
    expect(text).toContain('sex=[female]');
    expect(text).toContain('age=31');
    expect(text).toContain('[planDays:n=5]');
  });

  test('an unset weekly goal counts as four days, as Dart does', () => {
    store.getState().data!.collections.profile.weeklyGoal = 0;
    expect(planRequestText(store.getState().data!, tk, 'en', NOW)).toContain('[planDays:n=4]');
  });

  test('a beginner is told so; otherwise it counts the last 30 days', () => {
    expect(planRequestText(store.getState().data!, tk, 'en', NOW)).toContain('[planNoHistory]');

    const d = store.getState().data!;
    const set = [new LoggedSet(5, 60)];
    const ex = (): LoggedExercise => new LoggedExercise('EIeI8Vf', 'Barbell Bench Press', 'chest', set);
    d.collections.sessions.push(
      new LoggedSession(new Date(2026, 10, 18), 3600, [ex()]), // inside the window
      new LoggedSession(new Date(2026, 10, 10), 3600, [ex()]), // inside
      new LoggedSession(new Date(2026, 5, 1), 3600, [ex()]), // long before it
    );
    const text = planRequestText(store.getState().data!, tk, 'en', NOW);
    expect(text).toContain('[planHistory:n=2]');
    expect(text).not.toContain('[planNoHistory]');
  });

  test('the format it shows is the format the importer reads', () => {
    const text = planRequestText(store.getState().data!, tk, 'en', NOW);
    expect(text).toContain(PLAN_TEMPLATE);
    expect(text).toContain(PLAN_WEEKS_TEMPLATE);
    // The point of pinning the template: a reply copied from it parses.
    const parsed = parsePlan(PLAN_TEMPLATE);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.name).toBe('Upper A');
    expect(parsed[0]?.items).toHaveLength(3);
    expect(parsePlan(PLAN_WEEKS_TEMPLATE).length).toBeGreaterThan(0);
  });
});

describe('planSummaryText', () => {
  test('names the routine, its days, and a line per exercise', () => {
    const rid = store.getState().createRoutine('Upper A');
    store.getState().toggleRoutineExercise(rid, 'EIeI8Vf');
    store.getState().assignRoutineToDay(1, rid);
    const r = store.getState().data!.collections.routines.find((x) => x.id === rid)!;

    const text = planSummaryText(store.getState().data!, [r], tk, 'en');
    expect(text).toContain('Upper A · [weekdayShort:n=1]');
    expect(text).toContain('• Barbell Bench Press — ');
  });

  test('a routine on no day has no day list', () => {
    const rid = store.getState().createRoutine('Floating');
    const r = store.getState().data!.collections.routines.find((x) => x.id === rid)!;
    expect(planSummaryText(store.getState().data!, [r], tk, 'en')).toBe('Floating');
  });
});

describe('rpeResult', () => {
  test('scales your set up to a 1RM and back down to the goal', () => {
    // 100 kg × 5 @ RPE 8 is a ~120 kg single; 5 reps at RPE 8 comes back to 100.
    const one = rpeOneRm(100, 5, 8);
    expect(rpeTargetLoad(one, 5, 8, 2.5)).toBeCloseTo(100, 1);
  });

  test('an easier goal means less weight, a harder one more', () => {
    const one = rpeOneRm(100, 5, 8);
    expect(rpeTargetLoad(one, 8, 8, 2.5)).toBeLessThan(100);
    expect(rpeTargetLoad(one, 3, 10, 2.5)).toBeGreaterThan(100);
  });

  test('rounds to the plate step of the unit, as Dart does', () => {
    const one = rpeOneRm(100, 5, 8);
    const kg = rpeTargetLoad(one, 6, 9, 2.5);
    expect(kg * 10 % 25).toBe(0); // a multiple of 2.5
    const lb = rpeTargetLoad(rpeOneRm(225, 5, 8), 6, 9, 5);
    expect(lb % 5).toBe(0);
  });
});
