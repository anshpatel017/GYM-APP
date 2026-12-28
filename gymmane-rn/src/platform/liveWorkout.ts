/**
 * Platform-neutral contract for the ongoing workout notification.
 * liveWorkout.native.ts talks to our own Kotlin module.
 */
export type LiveContent = {
  title: string;
  text: string;
  sub: string | null;
  paused: boolean;
  actions: { id: string; label: string }[];
};

/** Dart's MethodCallHandler for 'action'. Returns an unsubscribe. */
export function onLiveAction(_fn: (id: string) => void): () => void {
  return () => {};
}

export async function showLive(_c: LiveContent, _channel: { name: string; why: string }): Promise<void> {}
export async function hideLive(): Promise<void> {}
export function liveAvailable(): boolean {
  return false;
}
