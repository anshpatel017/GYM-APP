/**
 * Rest-timer alarm. Ports lib/services/rest_alarm.dart.
 *
 * Dart schedules one notification (id 1001) with
 * AndroidScheduleMode.alarmClock when a rest starts, and cancels it when the
 * rest is cleared or the session ends. The style setting picks the channel:
 *
 *   loud    -> 'rest_timer'          alarm category, full-screen intent
 *   quiet   -> 'rest_timer_quiet'    reminder category, notification sound
 *   vibrate -> 'rest_timer_vibrate'  no sound, vibration only
 *
 * Dart also plays an in-app sound through audioplayers and fires haptics from
 * fireNow(); that half is F2 (sounds/haptics) and is not ported here. This is
 * the scheduled notification only — the one that has to work when the app is
 * backgrounded or killed, which is the point of the rest timer.
 *
 * The _generation guard is kept: a schedule that is superseded while awaiting
 * permission must not go on to arm a stale alarm.
 */
import {
  cancelId,
  ensureChannel,
  permissionGranted,
  requestPermission,
  scheduleIn,
  type ChannelSpec,
} from '../platform/notifications';
import { t } from '../i18n/i18n';
import { buzz, heavyImpact, playRestOver, stopRestOver } from '../platform/buzzer';
import { alarmPathFor } from '../platform/alarmStore';

/** Dart's _id = 1001, as an expo identifier. */
export const REST_ALARM_ID = 'gymmane-rest-1001';

/** Dart _pattern = Int64List.fromList([0, 350, 180, 350, 180, 600]). */
export const REST_VIBRATION_PATTERN = [0, 350, 180, 350, 180, 600];

export type AlarmStyle = 'loud' | 'quiet' | 'vibrate';

/** Dart's switch on `style`, as data. */
export function channelFor(style: string): ChannelSpec {
  switch (style) {
    case 'quiet':
      return {
        id: 'rest_timer_quiet',
        name: t('notifRestChannel'),
        description: t('notifRestChannelWhy'),
        importance: 'max',
        sound: true,
        vibration: true,
        vibrationPattern: REST_VIBRATION_PATTERN,
      };
    case 'vibrate':
      return {
        id: 'rest_timer_vibrate',
        name: t('notifRestChannel'),
        description: t('notifRestChannelWhy'),
        importance: 'max',
        sound: false,
        vibration: true,
        vibrationPattern: REST_VIBRATION_PATTERN,
      };
    default:
      // Dart's default arm: the loud one.
      return {
        id: 'rest_timer',
        name: t('notifRestChannel'),
        description: t('notifRestChannelWhy'),
        importance: 'max',
        sound: true,
        vibration: true,
      };
  }
}

let generation = 0;
let style: AlarmStyle = 'quiet';
let permissionAsked = false;

/**
 * Dart RestAlarm.ensurePermission: ask once per process, then leave it alone.
 * On Android 13+ POST_NOTIFICATIONS is a runtime grant, so without this the
 * alarm schedules happily and is never shown.
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    if (await permissionGranted()) return true;
    if (permissionAsked) return false;
    permissionAsked = true;
    return await requestPermission();
  } catch (e) {
    console.warn('[restAlarm] notification permission check failed:', e);
    return false;
  }
}

/** Dart: RestAlarm.instance.style = alarmStyle. */
export function setAlarmStyle(next: string): void {
  style = next === 'loud' || next === 'vibrate' ? next : 'quiet';
}

export function currentAlarmStyle(): AlarmStyle {
  return style;
}

/** Dart RestAlarm.schedule(Duration). */
export async function scheduleRestAlarm(seconds: number): Promise<void> {
  const mine = ++generation;
  if (seconds <= 0) return;
  try {
    await ensureNotificationPermission();
    if (mine !== generation) return;
    const channel = channelFor(style);
    await ensureChannel(channel);
    if (mine !== generation) return;
    await cancelId(REST_ALARM_ID);
    if (mine !== generation) return;
    await scheduleIn(
      REST_ALARM_ID,
      t('restOverTitle'),
      t('restOverBody'),
      seconds,
      channel.id,
    );
  } catch (e) {
    // Dart debugPrints here for the same reason: a rest timer that cannot arm
    // must not take the session down with it, but it must not fail silently
    // either.
    console.warn('[restAlarm] could not arm the rest alarm:', e);
  }
}

/**
 * Dart RestAlarm.fireNow, minus the "show an alert notification if the app is
 * not visible" branch: here the scheduled notification already covers that
 * case, and this only runs while the app is awake and on screen.
 *
 * Dart's ordering is kept, including the detail that the LOUD style gets the
 * lighter single impact — its alarm-stream sound is doing the work — while
 * quiet and vibrate get the full waveform.
 */
export async function fireRestNow(): Promise<void> {
  await cancelRestAlarm();
  try {
    if (style === 'loud') await heavyImpact();
    else await buzz();
  } catch {
    // haptics are a nicety; never let them break the set
  }
  // Dart: `if (style == 'vibrate') return;` — no sound on the vibrate style.
  if (style === 'vibrate') return;
  // Dart _source: the imported sound when there is one, else the asset.
  await playRestOver(alarmPathFor(customSound));
}

/** Dart RestAlarm.stopSound, called from startRest and skipRest. */
export async function stopRestSound(): Promise<void> {
  await stopRestOver();
}

/** Dart RestAlarm.cancel(). */
export async function cancelRestAlarm(): Promise<void> {
  generation++;
  try {
    await cancelId(REST_ALARM_ID);
  } catch {
    // ignored, as in Dart
  }
}

/** Test seam. */
export function resetRestAlarmForTests(): void {
  generation = 0;
  style = 'quiet';
  permissionAsked = false;
}

let customSound: string | null = null;

/** Dart: RestAlarm.instance.customSoundPath = alarmSoundPath. */
export function setCustomAlarmSound(basename: string | null): void {
  customSound = basename;
}

/** Dart RestAlarm.preview: play whatever the rest timer would play. */
export async function previewRestSound(): Promise<void> {
  await playRestOver(alarmPathFor(customSound));
}
