import { loadGymData } from '../src/persistence/gymData';
import { LoggedExercise, LoggedSession, LoggedSet, SetKind } from '../src/models/workout';
import { newRecordCount, summarizeFinish, vsLastVolume } from '../src/stats/finish';

const sess = (date: Date, exId: string, weight: number, reps = 5, kind = SetKind.normal): LoggedSession =>
  new LoggedSession(date, 1800, [new LoggedExercise(exId, 'Bench', 'chest', [new LoggedSet(reps, weight, kind)])]);

describe('newRecordCount', () => {
  test('counts an exercise that beats its previous best', () => {
    const prev = [sess(new Date(2026, 0, 1), 'EIeI8Vf', 80)];
    expect(newRecordCount(prev, sess(new Date(2026, 0, 8), 'EIeI8Vf', 85))).toBe(1);
    expect(newRecordCount(prev, sess(new Date(2026, 0, 8), 'EIeI8Vf', 80))).toBe(0); // equal is not a PR
    expect(newRecordCount(prev, sess(new Date(2026, 0, 8), 'EIeI8Vf', 75))).toBe(0);
  });

  test('a first-ever session for an exercise is a PR', () => {
    expect(newRecordCount([], sess(new Date(2026, 0, 1), 'EIeI8Vf', 60))).toBe(1);
  });

  test('warm-up-only sets never count as a PR', () => {
    const s = sess(new Date(2026, 0, 1), 'EIeI8Vf', 200, 5, SetKind.warmup);
    expect(newRecordCount([], s)).toBe(0);
  });
});

describe('summarizeFinish headline precedence', () => {
  test('a PR wins over everything', () => {
    const data = loadGymData({});
    const s = sess(new Date(), 'EIeI8Vf', 100);
    data.collections.sessions.push(s);
    const out = summarizeFinish(data, s);
    expect(out.prs).toBe(1);
    expect(out.headlineKey).toBe('finishHeadlinePr');
    expect(out.bodyKey).toBe('finishBodyPr');
  });

  test('no PR and no goal/streak → the default headline', () => {
    const data = loadGymData({});
    // a previous heavier session means this one sets no record
    const prev = sess(new Date(2020, 0, 1), 'EIeI8Vf', 200);
    const now = sess(new Date(), 'EIeI8Vf', 50);
    data.collections.sessions.push(prev, now);
    data.collections.profile.weeklyGoal = 99; // ensure the weekly goal is not hit
    const out = summarizeFinish(data, now);
    expect(out.prs).toBe(0);
    expect(out.goalHit).toBe(false);
    expect(out.headlineKey).toBe('finishHeadlineDefault');
  });

  test('carries the session totals through', () => {
    const data = loadGymData({});
    const s = sess(new Date(), 'EIeI8Vf', 100, 5);
    data.collections.sessions.push(s);
    const out = summarizeFinish(data, s);
    expect(out.sets).toBe(1);
    expect(out.volumeKg).toBe(500);
    expect(out.durationSec).toBe(1800);
  });
});

describe('vsLastVolume', () => {
  test('takes the most recent earlier session that shares an exercise', () => {
    const older = sess(new Date(2026, 0, 1), 'EIeI8Vf', 80);
    const newer = sess(new Date(2026, 0, 8), 'EIeI8Vf', 90);
    const now = sess(new Date(2026, 0, 15), 'EIeI8Vf', 100);
    // Dart walks back from the newest, so it is the 8th that counts, not the 1st.
    expect(vsLastVolume([older, newer, now], now)).toBe(newer.volume);
  });

  test('skips sessions with nothing in common', () => {
    const other = sess(new Date(2026, 0, 8), 'SOMETHINGELSE', 60);
    const mine = sess(new Date(2026, 0, 1), 'EIeI8Vf', 80);
    const now = sess(new Date(2026, 0, 15), 'EIeI8Vf', 100);
    // Comparing against a workout with no exercise in common says nothing.
    expect(vsLastVolume([mine, other, now], now)).toBe(mine.volume);
  });

  test('is null the first time these exercises are logged', () => {
    const now = sess(new Date(2026, 0, 15), 'EIeI8Vf', 100);
    expect(vsLastVolume([now], now)).toBeNull();
    expect(vsLastVolume([sess(new Date(2026, 0, 1), 'OTHER', 50), now], now)).toBeNull();
  });

  test('never compares the session with itself', () => {
    const now = sess(new Date(2026, 0, 15), 'EIeI8Vf', 100);
    expect(vsLastVolume([now, now], now)).toBeNull();
  });

  test('summarizeFinish carries it', () => {
    const data = loadGymData({});
    const before = sess(new Date(2026, 0, 1), 'EIeI8Vf', 80);
    const now = sess(new Date(2026, 0, 8), 'EIeI8Vf', 100);
    data.collections.sessions.push(before, now);
    expect(summarizeFinish(data, now).vsLastKg).toBe(before.volume);
    expect(summarizeFinish(data, before).vsLastKg).toBe(now.volume);
  });
});
