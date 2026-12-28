/**
 * Native custom alarm sound, ported from lib/services/alarm_store.dart.
 *
 * Dart keeps one sound at a time in <documents>/alarm and stores its basename,
 * clearing the directory before each import. Same here, so a replaced sound
 * does not leave the old file behind.
 */
import * as FileSystem from 'expo-file-system';
import { Audio } from 'expo-av';

import { newAlarmName } from '../media/alarmNaming';

const DIR_NAME = 'alarm';

let dir: string | null = null;

export async function initAlarmStore(): Promise<void> {
  try {
    const docs = FileSystem.documentDirectory;
    if (docs == null) return;
    const path = docs + DIR_NAME;
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) await FileSystem.makeDirectoryAsync(path, { intermediates: true });
    dir = path;
  } catch {
    dir = null;
  }
}

export function alarmPathFor(basename: string | null): string | null {
  if (dir == null || basename == null || basename.length === 0) return null;
  return `${dir}/${basename}`;
}

export async function clearAlarmSound(): Promise<void> {
  if (dir == null) return;
  try {
    for (const name of await FileSystem.readDirectoryAsync(dir)) {
      await FileSystem.deleteAsync(`${dir}/${name}`, { idempotent: true });
    }
  } catch {
    // ignored, as in Dart
  }
}

export async function importAlarmSound(srcUri: string): Promise<string | null> {
  if (dir == null) return null;
  try {
    // Dart clears first: only one custom sound is kept.
    await clearAlarmSound();
    const base = newAlarmName(srcUri);
    await FileSystem.copyAsync({ from: srcUri, to: `${dir}/${base}` });
    return base;
  } catch {
    return null;
  }
}

/**
 * Dart RestAlarm.probeDuration: load the file and ask for its length, polling
 * briefly because a just-opened source reports nothing at first.
 */
export async function probeAudioSeconds(uri: string): Promise<number | null> {
  let sound: Audio.Sound | null = null;
  try {
    const created = await Audio.Sound.createAsync({ uri }, { shouldPlay: false });
    sound = created.sound;
    for (let i = 0; i < 10; i++) {
      const status = await sound.getStatusAsync();
      if (status.isLoaded && status.durationMillis != null && status.durationMillis > 0) {
        return status.durationMillis / 1000;
      }
      await new Promise((r) => setTimeout(r, 120));
    }
    return null;
  } catch {
    return null;
  } finally {
    try {
      await sound?.unloadAsync();
    } catch {
      // already gone
    }
  }
}
