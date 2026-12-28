/**
 * Dart parity for `bodyWindows` (lib/state/stats_state.dart): the blocks the
 * timeline's muscle-map half is cut into.
 */
import { bodyWindows, bodyWindowDays, kPhotoIntervals } from '../src/stats/photos';
import { loadGymData } from '../src/persistence/gymData';
import { LoggedExercise, LoggedSession, LoggedSet } from '../src/models/workout';

const NOW = new Date(2026, 10, 28); // Saturday 28 Nov 2026

const sess = (date: Date, sets = 3): LoggedSession =>
  new LoggedSession(date, 1800, [
    new LoggedExercise(
      'EIeI8Vf',
      'Bench',
      'chest',
      Array.from({ length: sets }, () => new LoggedSet(5, 100)),
    ),
  ]);

describe('kPhotoIntervals', () => {
  test("is Dart's list, off first", () => {
    expect([...kPhotoIntervals]).toEqual([0, 15, 30, 60, 90]);
  });
});

describe('bodyWindowDays', () => {
  test('follows the photo interval, and falls back to 30 when it is off', () => {
    const data = loadGymData({});
    data.settings.photoIntervalDays = 15;
    expect(bodyWindowDays(data)).toBe(15);
    data.settings.photoIntervalDays = 0;
    expect(bodyWindowDays(data)).toBe(30);
  });
});

describe('bodyWindows', () => {
  test('no sessions, no windows', () => {
    expect(bodyWindows([], 30, NOW)).toEqual([]);
  });

  test('a window runs `step` days back from its end, today included', () => {
    const w = bodyWindows([sess(new Date(2026, 10, 20))], 30, NOW)[0];
    expect(w).toBeDefined();
    expect(w?.to).toEqual(new Date(2026, 10, 28));
    expect(w?.from).toEqual(new Date(2026, 9, 30)); // 30 days back, inclusive
    expect(w?.sessions).toBe(1);
  });

  test('walks back to the first session and no further', () => {
    const windows = bodyWindows(
      [sess(new Date(2026, 10, 20)), sess(new Date(2026, 8, 10))],
      30,
      NOW,
    );
    expect(windows).toHaveLength(2);
    expect(windows[1]?.sessions).toBe(1);
    // The empty block between them is dropped, as Dart drops it.
    expect(windows.every((w) => w.sessions > 0)).toBe(true);
  });

  test('the newest window is kept even when nothing was trained in it', () => {
    const windows = bodyWindows([sess(new Date(2026, 8, 10))], 30, NOW);
    expect(windows[0]?.sessions).toBe(0);
    expect(windows[0]?.to).toEqual(new Date(2026, 10, 28));
  });

  test('stops at twelve windows however long the history is', () => {
    const sessions = Array.from({ length: 40 }, (_, i) => sess(new Date(2026, 10, 28 - i * 15)));
    expect(bodyWindows(sessions, 15, NOW)).toHaveLength(12);
  });

  test('counts volume and sessions inside the window only', () => {
    const windows = bodyWindows(
      [sess(new Date(2026, 10, 20)), sess(new Date(2026, 10, 25)), sess(new Date(2026, 9, 1))],
      30,
      NOW,
    );
    expect(windows[0]?.sessions).toBe(2);
    expect(windows[0]?.volume).toBe(2 * 3 * 5 * 100);
  });

  test('heat is 0..1 per muscle, and an untrained muscle is absent or zero', () => {
    const w = bodyWindows([sess(new Date(2026, 10, 20), 30)], 30, NOW)[0];
    expect(w).toBeDefined();
    for (const v of Object.values(w?.heat ?? {})) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
    expect(w?.heat['chest'] ?? 0).toBeGreaterThan(0);
    expect(w?.heat['calves'] ?? 0).toBe(0);
  });
});
