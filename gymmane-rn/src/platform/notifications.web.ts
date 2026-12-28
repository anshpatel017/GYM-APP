/**
 * Web: a no-op. Dart's notification services are plugin-backed and do nothing
 * on web either (RestAlarm._ready stays false, and kIsWeb short-circuits).
 */
export type { ChannelSpec, Importance } from './notifications';

export async function ensureChannel(): Promise<void> {}
export async function scheduleIn(): Promise<void> {}
export async function scheduleAt(): Promise<void> {}
export async function cancelId(): Promise<void> {}
export async function permissionGranted(): Promise<boolean> {
  return false;
}
export async function requestPermission(): Promise<boolean> {
  return false;
}
