/**
 * Native: expo-notifications, LOCAL scheduling only.
 *
 * Android delivery goes through AlarmManager + the module's own
 * NotificationsService receiver. The Firebase/FCM components the package
 * declares are removed in AndroidManifest.xml, since this app never pushes.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { ChannelSpec } from './notifications';

export type { ChannelSpec, Importance } from './notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureChannel(spec: ChannelSpec): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(spec.id, {
    name: spec.name,
    description: spec.description,
    importance:
      spec.importance === 'max'
        ? Notifications.AndroidImportance.MAX
        : Notifications.AndroidImportance.DEFAULT,
    sound: spec.sound ? 'default' : null,
    enableVibrate: spec.vibration,
    vibrationPattern: spec.vibration ? spec.vibrationPattern : undefined,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

export async function scheduleIn(
  id: string,
  title: string,
  body: string,
  seconds: number,
  channelId: string,
): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.round(seconds)),
      channelId,
    },
  });
}

export async function scheduleAt(
  id: string,
  title: string,
  body: string,
  when: Date,
  channelId: string,
): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: when,
      channelId,
    },
  });
}

export async function cancelId(id: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(id);
}

export async function permissionGranted(): Promise<boolean> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted;
}

export async function requestPermission(): Promise<boolean> {
  const p = await Notifications.requestPermissionsAsync();
  return p.granted;
}
