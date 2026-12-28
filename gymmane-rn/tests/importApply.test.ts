import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { parseImport } from '../src/services/importFormats';
import { ParsedExercise, ParsedSession, ParsedSet, ParsedWeight } from '../src/services/importFormats';

/**
 * Dart importParsedSessions / importParsedWeights: the step between a parsed
 * export and the user's own history. Nothing in the RN app reached these
 * parsers until the Import from another app sheet was added, so these guard
 * the merge itself.
 */
beforeEach(() => {
  store.setState({ route: 'home', routeStack: [], data: loadGymData({}), rawDoc: {} });
});

function session(date: Date, name: string, reps: number, kg: number): ParsedSession {
  const s = new ParsedSession(date, 3600);
  const e = new ParsedExercise(name, null);
  e.sets.push(new ParsedSet(reps, kg));
  s.exercises.push(e);
  return s;
}

describe('importParsedSessions', () => {
  test('adds workouts and maps names onto catalog exercises', () => {
    const added = store
      .getState()
      .importParsedSessions([session(new Date(2026, 0, 5, 18), 'Barbell Bench Press', 5, 80)]);
    expect(added).toBe(1);
    const logged = store.getState().data?.collections.sessions ?? [];
    expect(logged).toHaveLength(1);
    // The catalog id, not an imp: placeholder.
    expect(logged[0]?.exercises[0]?.id).toBe('EIeI8Vf');
    expect(logged[0]?.exercises[0]?.primary).toBe('chest');
    expect(logged[0]?.exercises[0]?.sets[0]?.weight).toBe(80);
  });

  test('a name with no match keeps its own id and a guessed muscle', () => {
    store.getState().importParsedSessions([session(new Date(2026, 0, 6, 18), 'Zercher Good Thing', 8, 40)]);
    const ex = store.getState().data?.collections.sessions[0]?.exercises[0];
    expect(ex?.id.startsWith('imp:')).toBe(true);
    expect(ex?.name).toBe('Zercher Good Thing');
  });

  test('importing the same file twice adds nothing the second time', () => {
    const one = [session(new Date(2026, 0, 5, 18), 'Barbell Bench Press', 5, 80)];
    expect(store.getState().importParsedSessions(one)).toBe(1);
    expect(store.getState().importParsedSessions(one)).toBe(0);
    expect(store.getState().data?.collections.sessions).toHaveLength(1);
  });

  test('skips exercises with no sets, and workouts left empty by that', () => {
    const empty = new ParsedSession(new Date(2026, 0, 7, 18), 3600);
    empty.exercises.push(new ParsedExercise('Barbell Bench Press', null));
    expect(store.getState().importParsedSessions([empty])).toBe(0);
    expect(store.getState().data?.collections.sessions).toHaveLength(0);
  });

  test('leaves the history in date order', () => {
    store.getState().importParsedSessions([
      session(new Date(2026, 2, 1, 18), 'Barbell Bench Press', 5, 80),
      session(new Date(2026, 0, 1, 18), 'Barbell Bench Press', 5, 70),
    ]);
    const dates = (store.getState().data?.collections.sessions ?? []).map((s) => s.date.getTime());
    expect(dates).toEqual([...dates].sort((a, b) => a - b));
  });
});

describe('importParsedWeights', () => {
  test('adds one weigh-in per day and updates the profile', () => {
    const added = store
      .getState()
      .importParsedWeights([
        new ParsedWeight(new Date(2026, 0, 5), 80),
        new ParsedWeight(new Date(2026, 0, 6), 81),
      ]);
    expect(added).toBe(2);
    expect(store.getState().data?.collections.profile.weightKg).toBe(81);
  });

  test('a second reading on a day it already has is dropped', () => {
    store.getState().importParsedWeights([new ParsedWeight(new Date(2026, 0, 5, 7), 80)]);
    const again = store.getState().importParsedWeights([new ParsedWeight(new Date(2026, 0, 5, 20), 82)]);
    expect(again).toBe(0);
    expect(store.getState().data?.collections.bodyweight).toHaveLength(1);
  });

  test('ignores a reading of zero or less', () => {
    expect(store.getState().importParsedWeights([new ParsedWeight(new Date(2026, 0, 5), 0)])).toBe(0);
  });
});

describe('a parsed CSV reaches the history', () => {
  test('a Strong export lands as workouts', () => {
    const csv = [
      'Date,Workout Name,Exercise Name,Set Order,Weight,Reps',
      '"2026-01-05 18:00:00",Push,"Bench Press (Barbell)",1,80,5',
      '"2026-01-05 18:00:00",Push,"Bench Press (Barbell)",2,80,5',
    ].join('\n');
    const added = store.getState().importParsedSessions(parseImport(csv).sessions);
    expect(added).toBe(1);
    expect(store.getState().data?.collections.sessions[0]?.exercises[0]?.sets).toHaveLength(2);
  });
});
