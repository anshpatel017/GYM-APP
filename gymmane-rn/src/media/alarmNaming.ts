/**
 * Pure helpers from lib/services/alarm_store.dart, kept out of the platform
 * module so they run under the Node test env.
 */

/** Dart AlarmStore.audioExtensions. */
export const AUDIO_EXTENSIONS = [
  'mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus', 'wma', 'caf', 'aiff',
] as const;

/** Dart AlarmStore.maxDuration. */
export const MAX_ALARM_SECONDS = 15;

/** Dart AlarmStore._ext: the extension, or 'mp3' when there isn't one. */
export function alarmExt(path: string): string {
  const dot = path.lastIndexOf('.');
  if (dot < 0 || dot === path.length - 1) return 'mp3';
  return path.slice(dot + 1).toLowerCase();
}

/** Dart: 'alarm-${millisecondsSinceEpoch}.$ext'. */
export function newAlarmName(srcPath: string, now: number = Date.now()): string {
  return `alarm-${now}.${alarmExt(srcPath)}`;
}

/** Whether the picked file looks like audio GymMane can use. */
export function isSupportedAudio(path: string): boolean {
  return (AUDIO_EXTENSIONS as readonly string[]).includes(alarmExt(path));
}
