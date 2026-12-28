/**
 * Training and progress-photo reminders.
 * Ports lib/services/train_reminder.dart and lib/services/progress_reminder.dart.
 *
 * Dart does not use a repeating trigger: it enumerates the next few matching
 * days and schedules one notification each, ids _firstId.._firstId+13, over a
 * 28-day horizon. That is reproduced exactly, because the horizon and slot
 * count are what decide how long the reminders survive without the app being
 * opened.
 */
import { cancelId, ensureChannel, scheduleAt, type ChannelSpec } from '../platform/notifications';
import { t } from '../i18n/i18n';

/** Dart TrainReminder._firstId = 1010, _slots = 14, _horizonDays = 28. */
export const TRAIN_FIRST_ID = 1010;
export const TRAIN_SLOTS = 14;
export const TRAIN_HORIZON_DAYS = 28;

/** Dart ProgressReminder._id = 1002. */
export const PHOTO_ID = 'gymmane-photo-1002';

/** Dart ProgressReminder schedules at 10:00 local. */
export const PHOTO_HOUR = 10;

export const trainSlotId = (slot: number): string => `gymmane-train-${TRAIN_FIRST_ID + slot}`;

export function trainChannel(): ChannelSpec {
  return {
    id: 'train_reminder',
    name: t('notifTrainChannel'),
    description: t('notifTrainChannelWhy'),
    importance: 'default',
    sound: true,
    vibration: true,
  };
}

export function photoChannel(): ChannelSpec {
  return {
    id: 'progress_photo',
    name: t('notifPhotoChannel'),
    description: t('notifPhotoChannelWhy'),
    importance: 'default',
    sound: true,
    vibration: true,
  };
}

/** JS getDay() is Sun=0; Dart's DateTime.weekday is Mon=1..Sun=7. */
export function dartWeekday(d: Date): number {
  const js = d.getDay();
  return js === 0 ? 7 : js;
}

/**
 * Dart TrainReminder._schedule's loop, as a pure function so the slot maths can
 * be tested without a device.
 */
export function planTrainReminders(args: {
  minuteOfDay: number;
  weekdays: ReadonlySet<number>;
  skipToday: boolean;
  now: Date;
}): Date[] {
  const { minuteOfDay, weekdays, skipToday, now } = args;
  const out: Date[] = [];
  for (let i = skipToday ? 1 : 0; i < TRAIN_HORIZON_DAYS && out.length < TRAIN_SLOTS; i++) {
    const day = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + i,
      Math.floor(minuteOfDay / 60),
      minuteOfDay % 60,
    );
    if (day.getTime() <= now.getTime()) continue;
    if (weekdays.size > 0 && !weekdays.has(dartWeekday(day))) continue;
    out.push(day);
  }
  return out;
}

/** Dart fit_state: (smartReminder ? usualStartMinute : null) ?? trainReminderMin ?? 19*60. */
export function reminderMinute(args: {
  smartReminder: boolean;
  usualStartMinute: number | null;
  trainReminderMin: number | null;
}): number {
  const smart = args.smartReminder ? args.usualStartMinute : null;
  return smart ?? args.trainReminderMin ?? 19 * 60;
}

/** Dart fit_state reminderWeekdays. */
export function reminderWeekdays(args: {
  smartReminder: boolean;
  usualWeekdays: readonly number[];
  weeklyPlanDays: readonly number[];
}): Set<number> {
  if (args.smartReminder && args.usualWeekdays.length > 0) return new Set(args.usualWeekdays);
  return new Set(args.weeklyPlanDays);
}

/** Dart stats_state.trainedToday. */
export function trainedToday(dates: readonly Date[], now: Date): boolean {
  const key = (d: Date): string => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const today = key(now);
  return dates.some((d) => key(d) === today);
}

export async function cancelTrainReminders(): Promise<void> {
  for (let i = 0; i < TRAIN_SLOTS; i++) {
    try {
      await cancelId(trainSlotId(i));
    } catch {
      // Dart swallows each cancel individually.
    }
  }
}

export async function scheduleTrainReminders(args: {
  minuteOfDay: number;
  weekdays: ReadonlySet<number>;
  skipToday: boolean;
  now?: Date;
}): Promise<void> {
  await cancelTrainReminders();
  const when = planTrainReminders({ ...args, now: args.now ?? new Date() });
  if (when.length === 0) return;
  try {
    const channel = trainChannel();
    await ensureChannel(channel);
    for (let slot = 0; slot < when.length; slot++) {
      await scheduleAt(
        trainSlotId(slot),
        t('notifTrainTitle'),
        t('notifTrainBody'),
        when[slot]!,
        channel.id,
      );
    }
  } catch {
    // Dart returns on the first failure rather than taking the app down.
  }
}

export async function cancelProgressReminder(): Promise<void> {
  try {
    await cancelId(PHOTO_ID);
  } catch {
    // ignored, as in Dart
  }
}

/** Dart ProgressReminder.scheduleFor. */
export async function scheduleProgressReminder(
  day: Date,
  intervalDays: number,
  now: Date = new Date(),
): Promise<void> {
  await cancelProgressReminder();
  if (intervalDays <= 0) return;
  const when = new Date(day.getFullYear(), day.getMonth(), day.getDate(), PHOTO_HOUR);
  if (when.getTime() <= now.getTime()) return;
  try {
    const channel = photoChannel();
    await ensureChannel(channel);
    await scheduleAt(
      PHOTO_ID,
      t('notifPhotoTitle'),
      t('notifPhotoBody', { n: intervalDays }),
      when,
      channel.id,
    );
  } catch {
    // ignored, as in Dart
  }
}
