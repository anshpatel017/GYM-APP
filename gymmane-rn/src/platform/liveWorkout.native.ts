/**
 * Native bridge to our own Kotlin LiveWorkoutModule, standing in for Dart's
 * MethodChannel("gymmane/live").
 */
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';

import type { LiveContent } from './liveWorkout';

export type { LiveContent } from './liveWorkout';

type LiveNative = {
  show(opts: {
    title: string;
    text: string;
    sub: string | null;
    paused: boolean;
    channelName: string;
    channelWhy: string;
    actions: { id: string; label: string }[];
  }): void;
  hide(): void;
};

const native: LiveNative | undefined = (NativeModules as Record<string, unknown>)[
  'GymManeLiveWorkout'
] as LiveNative | undefined;

export function liveAvailable(): boolean {
  return Platform.OS === 'android' && native != null;
}

export async function showLive(
  c: LiveContent,
  channel: { name: string; why: string },
): Promise<void> {
  if (!liveAvailable()) return;
  try {
    native!.show({
      title: c.title,
      text: c.text,
      sub: c.sub,
      paused: c.paused,
      channelName: channel.name,
      channelWhy: channel.why,
      actions: c.actions,
    });
  } catch {
    // never let a notification break the session
  }
}

export async function hideLive(): Promise<void> {
  if (!liveAvailable()) return;
  try {
    native!.hide();
  } catch {
    // ignored
  }
}

/** Dart LiveWorkout's setMethodCallHandler for 'action'. */
export function onLiveAction(fn: (id: string) => void): () => void {
  const sub = DeviceEventEmitter.addListener('GymManeLiveAction', (id: unknown) => {
    if (typeof id === 'string' && id !== '') fn(id);
  });
  return () => sub.remove();
}
