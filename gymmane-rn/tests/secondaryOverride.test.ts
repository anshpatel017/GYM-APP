import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { allExercises } from '../src/catalog/library';
import { kExercises } from '../src/catalog/exercises';
import { kMuscles } from '../src/catalog/muscles';

/**
 * Dart setSecondary / resetSecondary / hasSecondaryOverride. RN loaded and
 * saved `secondaryOverride` but nothing could set it, so the catalog's own
 * helper muscles were final.
 */
const BENCH = 'EIeI8Vf'; // Barbell Bench Press
const base = kExercises.find((e) => e.id === BENCH);

beforeEach(() => {
  store.setState({ route: 'home', routeStack: [], data: loadGymData({}), rawDoc: {} });
});

function secondaryOf(id: string): string[] {
  const data = store.getState().data;
  return allExercises(data!).find((e) => e.id === id)?.secondary ?? [];
}

test('the catalog list is what you start from', () => {
  expect(secondaryOf(BENCH)).toEqual(base?.secondary);
  expect(store.getState().hasSecondaryOverride(BENCH)).toBe(false);
});

test('adding a muscle stores an override and shows up in the catalog', () => {
  store.getState().setSecondary(BENCH, [...(base?.secondary ?? []), 'quads']);
  expect(store.getState().hasSecondaryOverride(BENCH)).toBe(true);
  expect(secondaryOf(BENCH)).toContain('quads');
});

test('the list keeps the catalog muscle order, not the tap order', () => {
  // cleanSecondary walks kMuscles, so whatever order they were tapped in,
  // the stored list comes back in the catalog's order.
  const seat = new Map(kMuscles.map((m, i) => [m.id, i]));
  store.getState().setSecondary(BENCH, ['quads', 'triceps', 'shoulders']);
  const out = secondaryOf(BENCH);
  expect(out).toHaveLength(3);
  const seats = out.map((m) => seat.get(m) ?? -1);
  expect(seats).toEqual([...seats].sort((a, b) => a - b));
  expect(seats).not.toContain(-1);
});

test('the primary muscle can never be a secondary one', () => {
  store.getState().setSecondary(BENCH, [base!.primary, 'quads']);
  expect(secondaryOf(BENCH)).not.toContain(base!.primary);
});

test('setting it back to the catalog list drops the override', () => {
  store.getState().setSecondary(BENCH, [...(base?.secondary ?? []), 'quads']);
  expect(store.getState().hasSecondaryOverride(BENCH)).toBe(true);
  store.getState().setSecondary(BENCH, [...(base?.secondary ?? [])]);
  expect(store.getState().hasSecondaryOverride(BENCH)).toBe(false);
  expect(secondaryOf(BENCH)).toEqual(base?.secondary);
});

test('reset goes back to the catalog list', () => {
  store.getState().setSecondary(BENCH, ['quads']);
  store.getState().resetSecondary(BENCH);
  expect(store.getState().hasSecondaryOverride(BENCH)).toBe(false);
  expect(secondaryOf(BENCH)).toEqual(base?.secondary);
});

test('resetting an exercise with no override changes nothing', () => {
  store.getState().resetSecondary(BENCH);
  expect(secondaryOf(BENCH)).toEqual(base?.secondary);
});

test('an unknown id is ignored', () => {
  store.getState().setSecondary('no-such-exercise', ['quads']);
  expect(store.getState().data?.settings.secondaryOverride['no-such-exercise']).toBeUndefined();
});
