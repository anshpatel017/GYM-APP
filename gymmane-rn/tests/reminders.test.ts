/**
 * Dart parity for TrainReminder._schedule's slot loop and the fit_state
 * getters that feed it.
 */
import {
  TRAIN_HORIZON_DAYS,
  TRAIN_SLOTS,
  dartWeekday,
  planTrainReminders,
  reminderMinute,
  reminderWeekdays,
  trainedToday,
  trainSlotId,
} from '../src/services/reminders';

// A Wednesday, 09:00 local.
const now = new Date(2026, 10, 18, 9, 0, 0);

describe('dartWeekday', () => {
  it('maps Sunday to 7 and keeps Mon..Sat', () => {
    expect(dartWeekday(new Date(2026, 10, 15))).toBe(7); // Sunday
    expect(dartWeekday(new Date(2026, 10, 16))).toBe(1); // Monday
    expect(dartWeekday(new Date(2026, 10, 18))).toBe(3); // Wednesday
    expect(dartWeekday(new Date(2026, 10, 21))).toBe(6); // Saturday
  });
});

describe('planTrainReminders', () => {
  it('fills at most Dart’s 14 slots', () => {
    const out = planTrainReminders({
      minuteOfDay: 19 * 60,
      weekdays: new Set(),
      skipToday: false,
      now,
    });
    expect(out).toHaveLength(TRAIN_SLOTS);
  });

  it('only picks the requested weekdays', () => {
    const out = planTrainReminders({
      minuteOfDay: 19 * 60,
      weekdays: new Set([1, 3]), // Mon + Wed
      skipToday: false,
      now,
    });
    expect(out.every((d) => [1, 3].includes(dartWeekday(d)))).toBe(true);
  });

  it('skips a time that has already passed today', () => {
    const out = planTrainReminders({
      minuteOfDay: 8 * 60, // 08:00, already gone at 09:00
      weekdays: new Set(),
      skipToday: false,
      now,
    });
    expect(out[0]!.getDate()).toBe(19); // tomorrow, not today
  });

  it('honours skipToday even when the time is still ahead', () => {
    const out = planTrainReminders({
      minuteOfDay: 19 * 60,
      weekdays: new Set(),
      skipToday: true,
      now,
    });
    expect(out[0]!.getDate()).toBe(19);
  });

  it('never looks past Dart’s 28-day horizon', () => {
    const out = planTrainReminders({
      minuteOfDay: 19 * 60,
      weekdays: new Set([3]), // Wednesdays only -> 4 inside the horizon
      skipToday: false,
      now,
    });
    expect(out.length).toBeLessThanOrEqual(TRAIN_SLOTS);
    const last = out[out.length - 1]!;
    const days = Math.round((last.getTime() - now.getTime()) / 86400000);
    expect(days).toBeLessThan(TRAIN_HORIZON_DAYS);
  });

  it('numbers slots from Dart’s base id', () => {
    expect(trainSlotId(0)).toBe('gymmane-train-1010');
    expect(trainSlotId(13)).toBe('gymmane-train-1023');
  });
});

describe('reminderMinute', () => {
  it('prefers the habit time only when smart is on', () => {
    expect(
      reminderMinute({ smartReminder: true, usualStartMinute: 7 * 60, trainReminderMin: 19 * 60 }),
    ).toBe(7 * 60);
    expect(
      reminderMinute({ smartReminder: false, usualStartMinute: 7 * 60, trainReminderMin: 19 * 60 }),
    ).toBe(19 * 60);
  });

  it('falls back through to Dart’s 19:00 default', () => {
    expect(
      reminderMinute({ smartReminder: true, usualStartMinute: null, trainReminderMin: null }),
    ).toBe(19 * 60);
  });
});

describe('reminderWeekdays', () => {
  it('uses habit days when smart is on and there are any', () => {
    expect([
      ...reminderWeekdays({ smartReminder: true, usualWeekdays: [2, 4], weeklyPlanDays: [1] }),
    ]).toEqual([2, 4]);
  });

  it('falls back to the weekly plan when smart finds no habit', () => {
    expect([
      ...reminderWeekdays({ smartReminder: true, usualWeekdays: [], weeklyPlanDays: [1, 5] }),
    ]).toEqual([1, 5]);
  });
});

describe('trainedToday', () => {
  it('is true only for a session dated today', () => {
    expect(trainedToday([new Date(2026, 10, 18, 7, 0)], now)).toBe(true);
    expect(trainedToday([new Date(2026, 10, 17, 7, 0)], now)).toBe(false);
    expect(trainedToday([], now)).toBe(false);
  });
});
