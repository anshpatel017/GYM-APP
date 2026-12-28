/** Web: no ongoing notification, as in Dart (LiveWorkout._supported is false). */
export type { LiveContent } from './liveWorkout';
export async function showLive(): Promise<void> {}
export async function hideLive(): Promise<void> {}
export function onLiveAction(_fn: (id: string) => void): () => void {
  return () => {};
}
export function liveAvailable(): boolean {
  return false;
}
