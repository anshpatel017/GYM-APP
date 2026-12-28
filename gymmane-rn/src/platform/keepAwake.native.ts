/** Native: expo-keep-awake holds an Android WAKE_LOCK for as long as it is on. */
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

export async function setKeepAwake(on: boolean, tag: string): Promise<void> {
  if (on) await activateKeepAwakeAsync(tag);
  else await deactivateKeepAwake(tag);
}
