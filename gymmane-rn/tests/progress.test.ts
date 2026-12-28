import { setupMissing, setupSteps } from '../src/stats/setup';
import { daysDoneThisWeek, goalPct, isDayDone, prsThisWeek, todayIndex } from '../src/stats/stats';
import { daysUntilPhoto, nextPhotoDue, photoDue } from '../src/stats/photos';
import { loadGymData } from '../src/persistence/gymData';
import type { Json } from '../src/models/json';
import { LoggedExercise, LoggedSession, LoggedSet } from '../src/models/workout';
import {
  dailyVolumes,
  sessionsThisWeek,
  volumeChartPoints,
  volumeThisWeekKg,
  weekStartDate,
} from '../src/stats/stats';
import { shiftDays } from '../src/utils/num';

const now = new Date(2026, 9, 30, 12, 0, 0); // 2026-10-30

function sess(date: Date, repsForVolume: number): LoggedSession {
  // volume = reps × 20
  return new LoggedSession(date, 3600, [
    new LoggedExercise('EIeI8Vf', 'Barbell Bench Press', 'chest', [new LoggedSet(repsForVolume, 20)]),
  ]);
}

describe('volume series', () => {
  test('dailyVolumes aligns to the last N days (oldest→newest)', () => {
    const sessions = [sess(now, 10), sess(shiftDays(now, -1), 5)]; // 200 today, 100 yesterday
    expect(dailyVolumes(sessions, 3, now)).toEqual([0, 100, 200]);
  });

  test('volumeChartPoints is 12 cumulative points totalling the 30-day volume', () => {
    const sessions = [sess(now, 10), sess(shiftDays(now, -1), 5)];
    const pts = volumeChartPoints(sessions, now);
    expect(pts).toHaveLength(12);
    expect(pts[11]).toBe(300);
    for (let i = 0; i < pts.length - 1; i++) expect(pts[i]! <= pts[i + 1]!).toBe(true);
  });
});

describe('this week', () => {
  test('counts only sessions inside the current week', () => {
    const ws = weekStartDate(1, now); // Monday-based
    const inWeek = sess(now, 10);
    const beforeWeek = sess(shiftDays(ws, -1), 5); // day before the week → excluded
    expect(sessionsThisWeek([inWeek, beforeWeek], 1, now)).toBe(1);
    expect(volumeThisWeekKg([inWeek, beforeWeek], 1, now)).toBe(200);
  });
});

describe('progress photo scheduling', () => {
  const shot = (iso: string, withPhoto = true): Json => ({
    id: iso, d: iso, w: 80,
    ...(withPhoto ? { s: { front: 'front.jpg' } } : {}),
  });

  test('no interval, or no photo yet, means nothing is due', () => {
    const off = loadGymData({ photoEvery: 0, shots: [shot('2026-01-01T09:00:00.000')] });
    expect(nextPhotoDue(off)).toBeNull();
    expect(daysUntilPhoto(off)).toBeNull();
    expect(photoDue(off)).toBe(false);

    const empty = loadGymData({ photoEvery: 30, shots: [] });
    expect(nextPhotoDue(empty)).toBeNull();
    expect(photoDue(empty)).toBe(false);
  });

  test('the clock starts at the newest photo, not the newest entry', () => {
    // Dart's timeline drops entries that carry no photo, so a later
    // photo-less weigh-in must not push the next one back.
    const data = loadGymData({
      photoEvery: 30,
      shots: [shot('2026-10-01T09:00:00.000'), shot('2026-10-20T09:00:00.000', false)],
    });
    const due = nextPhotoDue(data);
    expect(due).not.toBeNull();
    expect(due!.getMonth()).toBe(9); // October
    expect(due!.getDate()).toBe(31); // 1 Oct + 30 days
  });

  test('due counts down to zero and then stays due', () => {
    const data = loadGymData({ photoEvery: 10, shots: [shot('2026-11-01T09:00:00.000')] });
    expect(daysUntilPhoto(data, new Date(2026, 10, 5))).toBe(6);
    expect(photoDue(data, new Date(2026, 10, 5))).toBe(false);
    expect(daysUntilPhoto(data, new Date(2026, 10, 11))).toBe(0);
    expect(photoDue(data, new Date(2026, 10, 11))).toBe(true);
    expect(photoDue(data, new Date(2026, 11, 1))).toBe(true); // overdue stays due
  });
});

describe('the Progress setup checklist', () => {
  const routes = (d: ReturnType<typeof loadGymData>): string[] => setupMissing(d).map((s) => s.route);

  test('a fresh account has all four steps open, in Dart\'s order', () => {
    expect(setupSteps(loadGymData({})).map((s) => s.route)).toEqual(['train', 'weight', 'measures', 'timeline']);
    expect(routes(loadGymData({}))).toHaveLength(4);
  });

  test('each collection ticks off its own step', () => {
    expect(routes(loadGymData({ sessions: [{ d: '2026-11-01T10:00:00.000', dur: 60, ex: [] }] })))
      .not.toContain('train');
    expect(routes(loadGymData({ bodyweight: [{ d: '2026-11-01T10:00:00.000', kg: 80 }] })))
      .not.toContain('weight');
    expect(routes(loadGymData({ shots: [{ id: 'a', d: '2026-11-01T10:00:00.000' }] })))
      .not.toContain('timeline');
  });

  test('with everything logged nothing is left, so the card hides', () => {
    const full = loadGymData({
      sessions: [{ d: '2026-11-01T10:00:00.000', dur: 60, ex: [] }],
      bodyweight: [{ d: '2026-11-01T10:00:00.000', kg: 80 }],
      measures: [{ d: '2026-11-01T10:00:00.000', m: { waist: 80 } }],
      shots: [{ id: 'a', d: '2026-11-01T10:00:00.000' }],
    });
    expect(setupMissing(full)).toEqual([]);
    expect(setupSteps(full).every((s) => s.done)).toBe(true);
  });
});

describe('the week strip and goal ring', () => {
  const data = (over: Record<string, unknown> = {}) =>
    loadGymData({ weekStart: 1, profile: { goal: 4 }, ...over });

  test('todayIndex places today in the right column for either week start', () => {
    const sat = new Date(2026, 10, 14); // a Saturday
    expect(todayIndex(1, sat)).toBe(5); // Monday start -> 6th column
    expect(todayIndex(7, sat)).toBe(6); // Sunday start -> 7th column
  });

  test('a day counts as done from a session or a manual check-in', () => {
    const now = new Date(2026, 10, 14);
    const withSession = data({
      sessions: [{ d: '2026-11-11T10:00:00.000', dur: 60, ex: [] }],
    });
    expect(isDayDone(withSession, 2, now)).toBe(true); // Wednesday
    expect(isDayDone(withSession, 3, now)).toBe(false);

    const checked = data({ checkins: ['2026-11-12'] });
    expect(isDayDone(checked, 3, now)).toBe(true); // Thursday, no session
  });

  test('the ring fills toward the weekly goal and caps at 100', () => {
    const now = new Date(2026, 10, 14);
    expect(goalPct(data(), now)).toBe(0);
    const two = data({ checkins: ['2026-11-9', '2026-11-10'] });
    expect(daysDoneThisWeek(two, now)).toBe(2);
    expect(goalPct(two, now)).toBe(50);
    const many = data({ checkins: ['2026-11-9','2026-11-10','2026-11-11','2026-11-12','2026-11-13'] });
    expect(goalPct(many, now)).toBe(100);
  });

  test('prsThisWeek counts only records actually set this week', () => {
    const now = new Date(2026, 10, 14);
    const lift = (iso: string, w: number) => ({
      d: iso, dur: 60,
      ex: [{ id: 'EIeI8Vf', n: 'Bench', p: 'chest', s: [{ r: 5, w }] }],
    });
    // the best lift is old, so nothing was beaten this week
    expect(prsThisWeek(data({ sessions: [lift('2026-10-01T10:00:00.000', 100), lift('2026-11-11T10:00:00.000', 80)] }), now)).toBe(0);
    // the best lift is this week
    expect(prsThisWeek(data({ sessions: [lift('2026-10-01T10:00:00.000', 80), lift('2026-11-11T10:00:00.000', 100)] }), now)).toBe(1);
  });
});
