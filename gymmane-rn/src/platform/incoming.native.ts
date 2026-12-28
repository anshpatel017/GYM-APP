/**
 * Native bridge to our Kotlin IncomingShare, standing in for Dart's
 * MethodChannel("gymmane/incoming").
 */
import { NativeModules, Platform } from 'react-native';

type Native = { takeIncomingText(): Promise<string | null> };

const native: Native | undefined = (NativeModules as Record<string, unknown>)[
  'GymManeLiveWorkout'
] as Native | undefined;

export async function takeIncomingText(): Promise<string | null> {
  if (Platform.OS !== 'android' || native == null) return null;
  try {
    const text = await native.takeIncomingText();
    return text == null || text.trim() === '' ? null : text;
  } catch {
    return null;
  }
}
