import { usualStartMinute, usualWeekdays, hasTrainingHabit } from '../src/stats/stats';
import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { BodyweightEntry } from '../src/models';
import { LoggedExercise, LoggedSession, LoggedSet } from '../src/models/workout';

/**
 * Dart usualWeekdays / usualStartMinute: what the smart reminder learns from
 * the last 120 days. RN stored `trainSmart` in the blob but the Settings row
 * never showed it and nothing worked out the habit, so the row read as a
 * plain fixed time whatever the setting said.
 */
const NOW = new Date(2026, 10, 20, 9, 0, 0); // Friday 20 Nov 2026

function at(day: Date, hour: number, minute = 0, durationSec = 3600): LoggedSession {
  // Dart stores the END time, so a 09:00 start with an hour on it is 10:00.
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
  end.setSeconds(end.getSeconds() + durationSec);
  return new LoggedSession(end, durationSec, [
    new LoggedExercise('EIeI8Vf', 'Barbell Bench Press', 'chest', [new LoggedSet(5, 60)]),
  ]);
}

describe('usualWeekdays', () => {
  test('nothing to learn from an empty history', () => {
    expect(usualWeekdays([], NOW)).toEqual([]);
  });

  test('one workout a day is not a habit yet', () => {
    const s = [at(new Date(2026, 10, 16), 18), at(new Date(2026, 10, 17), 18)];
    expect(usualWeekdays(s, NOW)).toEqual([]);
  });

  test('picks the days you keep coming back to', () => {
    const s = [
      at(new Date(2026, 10, 2), 18), // Mon
      at(new Date(2026, 10, 9), 18), // Mon
      at(new Date(2026, 10, 16), 18), // Mon
      at(new Date(2026, 10, 4), 18), // Wed
      at(new Date(2026, 10, 11), 18), // Wed
      at(new Date(2026, 10, 18), 18), // Wed
      at(new Date(2026, 10, 7), 18), // one stray Saturday
    ];
    expect(usualWeekdays(s, NOW)).toEqual([1, 3]);
  });

  test('anything older than the window is ignored', () => {
    const old = new Date(2026, 4, 4); // May, well past 120 days
    expect(usualWeekdays([at(old, 18), at(old, 18)], NOW)).toEqual([]);
  });
});

describe('usualStartMinute', () => {
  test('needs three workouts before it says anything', () => {
    const s = [at(new Date(2026, 10, 16), 18), at(new Date(2026, 10, 17), 18)];
    expect(usualStartMinute(s, NOW)).toBeNull();
  });

  test('is the median start, down to the quarter hour', () => {
    const s = [
      at(new Date(2026, 10, 16), 17, 50),
      at(new Date(2026, 10, 17), 18, 10),
      at(new Date(2026, 10, 18), 18, 40),
    ];
    // Median start is 18:10, which floors to 18:00.
    expect(usualStartMinute(s, NOW)).toBe(18 * 60);
  });
});

test('hasTrainingHabit wants both', () => {
  expect(hasTrainingHabit([], NOW)).toBe(false);
  const s = [
    at(new Date(2026, 10, 2), 18),
    at(new Date(2026, 10, 9), 18),
    at(new Date(2026, 10, 16), 18),
  ];
  expect(hasTrainingHabit(s, NOW)).toBe(true);
});

describe('deleteBodyweight', () => {
  beforeEach(() => {
    store.setState({ route: 'home', routeStack: [], data: loadGymData({}), rawDoc: {} });
  });

  test('drops the entry and follows the newest one left', () => {
    const d = store.getState().data!;
    d.collections.bodyweight.push(
      new BodyweightEntry(new Date(2026, 10, 1), 80),
      new BodyweightEntry(new Date(2026, 10, 10), 81),
    );
    d.collections.profile.weightKg = 81;

    const last = d.collections.bodyweight[1]!;
    store.getState().deleteBodyweight(last);
    expect(store.getState().data!.collections.bodyweight).toHaveLength(1);
    expect(store.getState().data!.collections.profile.weightKg).toBe(80);
  });

  test('an entry that is not there changes nothing', () => {
    const d = store.getState().data!;
    d.collections.bodyweight.push(new BodyweightEntry(new Date(2026, 10, 1), 80));
    store.getState().deleteBodyweight(new BodyweightEntry(new Date(2026, 10, 2), 90));
    expect(store.getState().data!.collections.bodyweight).toHaveLength(1);
  });
});
