/**
 * Platform-neutral contract for LOCAL notifications.
 * notifications.native.ts / notifications.web.ts hold the implementations.
 *
 * Everything here is scheduled on-device. Nothing is pushed: the app has no
 * INTERNET permission, and the Firebase stack expo-notifications ships with is
 * stripped at manifest-merge time (see android/app/src/main/AndroidManifest.xml).
 */

export type Importance = 'max' | 'default';

export type ChannelSpec = {
  id: string;
  name: string;
  description?: string;
  importance: Importance;
  sound: boolean;
  vibration: boolean;
  /** Dart vibrationPattern, in ms: [wait, on, off, on, ...]. */
  vibrationPattern?: number[];
};

export async function ensureChannel(_spec: ChannelSpec): Promise<void> {}

export async function scheduleIn(
  _id: string,
  _title: string,
  _body: string,
  _seconds: number,
  _channelId: string,
): Promise<void> {}

export async function scheduleAt(
  _id: string,
  _title: string,
  _body: string,
  _when: Date,
  _channelId: string,
): Promise<void> {}

export async function cancelId(_id: string): Promise<void> {}

export async function permissionGranted(): Promise<boolean> {
  return false;
}

export async function requestPermission(): Promise<boolean> {
  return false;
}
