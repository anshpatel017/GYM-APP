/** Web: no file system for a custom alarm sound. */
export async function initAlarmStore(): Promise<void> {}
export function alarmPathFor(_basename: string | null): string | null {
  return null;
}
export async function importAlarmSound(_srcUri: string): Promise<string | null> {
  return null;
}
export async function clearAlarmSound(): Promise<void> {}
export async function probeAudioSeconds(_uri: string): Promise<number | null> {
  return null;
}
