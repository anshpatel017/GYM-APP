/**
 * Platform-neutral contract for the custom rest-alarm sound, ported from
 * lib/services/alarm_store.dart: one imported file at a time, kept in the
 * app's own directory and referenced by basename.
 */
export async function initAlarmStore(): Promise<void> {}

export function alarmPathFor(_basename: string | null): string | null {
  return null;
}

/** Dart AlarmStore.importSound: clears the old one, copies the new one in. */
export async function importAlarmSound(_srcUri: string): Promise<string | null> {
  return null;
}

/** Dart AlarmStore.clear. */
export async function clearAlarmSound(): Promise<void> {}

/** Dart RestAlarm.probeDuration, in seconds; null when it cannot be read. */
export async function probeAudioSeconds(_uri: string): Promise<number | null> {
  return null;
}
