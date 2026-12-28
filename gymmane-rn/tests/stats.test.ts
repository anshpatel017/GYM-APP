import { LoggedExercise, LoggedSession, LoggedSet, PrKind, SetKind } from '../src/models/workout';
import {
  athleteLevel,
  currentStreak,
  heatLevel,
  heatmapWeekDate,
  heatmapWeeksFor,
  overallRecovery,
  muscleRecovery,
  personalRecords,
} from '../src/stats/stats';
import { clearsLevel, levelUpReps, nextStepOf } from '../src/catalog/progressions';
import { AwardId, awardGoal, awardProgress, hasAward, kAwardOrder } from '../src/catalog/awards';
import { kExerciseById } from '../src/catalog/exercises';

const secondaryOf = (id: string): string[] => kExerciseById.get(id)?.secondary ?? [];

function benchSession(date: Date, sets: LoggedSet[]): LoggedSession {
  return new LoggedSession(date, 3600, [
    new LoggedExercise('EIeI8Vf', 'Barbell Bench Press', 'chest', sets),
  ]);
}

describe('level & heatmap', () => {
  test('athleteLevel = 1 + sessions/10', () => {
    expect(athleteLevel(0)).toBe(1);
    expect(athleteLevel(9)).toBe(1);
    expect(athleteLevel(10)).toBe(2);
    expect(athleteLevel(25)).toBe(3);
  });

  test('heatLevel buckets', () => {
    expect(heatLevel(0)).toBe(0);
    expect(heatLevel(0.2)).toBe(1);
    expect(heatLevel(0.4)).toBe(2);
    expect(heatLevel(0.7)).toBe(3);
    expect(heatLevel(1)).toBe(4);
  });
});

describe('personal records', () => {
  test('weight PR picks best weight + best 1RM', () => {
    const sessions = [
      benchSession(new Date(2026, 9, 1), [new LoggedSet(5, 60), new LoggedSet(5, 62.5)]),
      benchSession(new Date(2026, 9, 8), [new LoggedSet(3, 70)]),
    ];
    const prs = personalRecords(sessions);
    expect(prs).toHaveLength(1);
    expect(prs[0]?.kind).toBe(PrKind.weight);
    expect(prs[0]?.best).toBe(70);
    expect(prs[0]?.oneRm).toBeCloseTo(77, 6); // 70 * (1 + 3/30)
  });

  test('warm-up sets are excluded', () => {
    const prs = personalRecords([
      benchSession(new Date(2026, 9, 1), [new LoggedSet(5, 100, SetKind.warmup)]),
    ]);
    expect(prs).toHaveLength(0);
  });
});

describe('streak', () => {
  const now = new Date(2026, 9, 25, 12, 0, 0);
  const noPlan = new Set<number>();

  test('consecutive days count', () => {
    const sessions = [
      benchSession(new Date(2026, 9, 25), [new LoggedSet(5, 60)]),
      benchSession(new Date(2026, 9, 24), [new LoggedSet(5, 60)]),
    ];
    expect(currentStreak(sessions, [], noPlan, now)).toBe(2);
  });

  test('a gap breaks the streak when the day is not a planned rest day', () => {
    const sessions = [
      benchSession(new Date(2026, 9, 25), [new LoggedSet(5, 60)]),
      benchSession(new Date(2026, 9, 23), [new LoggedSet(5, 60)]),
    ];
    expect(currentStreak(sessions, [], noPlan, now)).toBe(1);
  });
});

describe('recovery model', () => {
  const now = new Date(2026, 9, 25, 12, 0, 0);

  test('a fresh failure set fatigues the trained muscles', () => {
    const sessions = [benchSession(now, [new LoggedSet(5, 80, SetKind.failure)])];
    const rec = muscleRecovery(sessions, secondaryOf, now);
    // chest: 1 - (1.2 * 1 * e^0) / 8 = 0.85
    expect(rec['chest']).toBeCloseTo(0.85, 6);
    // triceps (secondary, 0.5): 1 - 0.6/8 = 0.925
    expect(rec['triceps']).toBeCloseTo(0.925, 6);
    expect(overallRecovery(sessions, secondaryOf, now)).toBeLessThan(100);
  });

  test('no data = fully recovered', () => {
    expect(overallRecovery([], secondaryOf, now)).toBe(100);
  });
});

describe('progressions', () => {
  test('nextStepOf walks the chain', () => {
    expect(nextStepOf('wall-push-up')).toBe('incline-push-up');
    expect(nextStepOf('pseudo-planche-push-up')).toBeNull(); // last in chain
    expect(nextStepOf('not-a-real-id')).toBeNull();
  });

  test('clearsLevel needs 3 working sets at the rep target', () => {
    const three = [new LoggedSet(8, 40), new LoggedSet(8, 40), new LoggedSet(9, 40)];
    expect(clearsLevel(three, 8)).toBe(true);
    expect(clearsLevel(three.slice(0, 2), 8)).toBe(false);
    const withWarmup = [new LoggedSet(8, 40, SetKind.warmup), ...three.slice(0, 2)];
    expect(clearsLevel(withWarmup, 8)).toBe(false); // warm-up does not count
  });

  test('slow lifts use a rep target of 5', () => {
    expect(levelUpReps('nordic-curl')).toBe(5);
    expect(levelUpReps('wall-push-up')).toBe(8);
  });
});

describe('awards', () => {
  test('20 awards in declared order', () => {
    expect(kAwardOrder).toHaveLength(20);
    expect(kAwardOrder[0]).toBe(AwardId.firstStep);
    expect(kAwardOrder[19]).toBe(AwardId.workouts365);
  });

  test('goals + progress', () => {
    expect(awardGoal(AwardId.streak7)).toBe(7);
    expect(awardGoal(AwardId.tonnes100)).toBe(100000);
    expect(hasAward(7, AwardId.streak7)).toBe(true);
    expect(hasAward(6, AwardId.streak7)).toBe(false);
    expect(awardProgress(3, AwardId.streak7)).toBeCloseTo(3 / 7, 6);
    expect(awardProgress(100, AwardId.streak7)).toBe(1); // clamped
  });
});

describe('home heatmap grid', () => {
  // Dart heatmapWeeksFor / heatmapWeekDate: the Home grid is twelve whole
  // weeks, not the last 84 days, so its columns line up with the week strip.
  const WEEKS = 12;

  it('starts cell 0 on the week start, eleven weeks back', () => {
    // Wednesday 2026-11-11, weeks starting Monday.
    const now = new Date(2026, 10, 11, 9, 0, 0);
    const first = heatmapWeekDate(0, 1, WEEKS, now);
    expect(first.getDay()).toBe(1); // Monday
    const thisWeekStart = heatmapWeekDate((WEEKS - 1) * 7, 1, WEEKS, now);
    expect(thisWeekStart.getDay()).toBe(1);
    expect(Math.round((thisWeekStart.getTime() - first.getTime()) / 86400000)).toBe(77);
  });

  it('follows a Sunday week start', () => {
    const now = new Date(2026, 10, 11, 9, 0, 0);
    expect(heatmapWeekDate(0, 7, WEEKS, now).getDay()).toBe(0);
  });

  it('leaves the rest of this week blank', () => {
    const now = new Date(2026, 10, 11, 9, 0, 0); // Wednesday: index 2
    const levels = heatmapWeeksFor(WEEKS, 1, [], [], now);
    expect(levels).toHaveLength(WEEKS * 7);
    // Thursday to Sunday are still to come.
    expect(levels.slice(-4)).toEqual([-1, -1, -1, -1]);
    expect(levels[levels.length - 5]).toBe(0);
  });

  it('puts today in the last drawn cell', () => {
    const now = new Date(2026, 10, 11, 9, 0, 0);
    const levels = heatmapWeeksFor(WEEKS, 1, [], [], now);
    const lastDrawn = levels.reduce((at, v, i) => (v >= 0 ? i : at), -1);
    const d = heatmapWeekDate(lastDrawn, 1, WEEKS, now);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(10);
    expect(d.getDate()).toBe(11);
  });
});
