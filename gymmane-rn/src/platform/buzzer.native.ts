/**
 * Native: the rest-over buzz and sound.
 *
 * Dart's buzz is a custom waveform (MainActivity.buzz ->
 * VibrationEffect.createWaveform([0,350,180,350,180,600], -1)). expo-haptics
 * only offers preset impact styles and cannot express a waveform, so the
 * waveform uses React Native's own Vibration API, which takes exactly that
 * pattern. VIBRATE was already declared. expo-haptics is used only where Dart
 * asks for a single heavy impact.
 */
import { Platform, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';

import { BUZZ_PATTERN } from './buzzer';

export { BUZZ_PATTERN } from './buzzer';

export async function buzz(): Promise<void> {
  try {
    // Android takes the pattern as-is; iOS ignores the timings, so fall back
    // to the heavy impact Dart uses there anyway.
    if (Platform.OS === 'android') Vibration.vibrate(BUZZ_PATTERN, false);
    else await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  } catch {
    // Dart falls back to HapticFeedback.heavyImpact when the channel fails.
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } catch {
      // nothing left to try
    }
  }
}

export async function heavyImpact(): Promise<void> {
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  } catch {
    // ignored, as in Dart
  }
}

let sound: Audio.Sound | null = null;
let loudContext: boolean | null = null;

/**
 * Dart _applyAudioContext: the loud style plays through the ALARM stream so it
 * is heard over a silent/vibrate profile; the others use the notification
 * stream. Re-applied only when the style changes, as Dart guards on _contextFor.
 */
export async function setLoudAudio(loud: boolean): Promise<void> {
  if (loudContext === loud) return;
  loudContext = loud;
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: loud,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  } catch {
    loudContext = null;
  }
}

/**
 * Dart RestAlarm._source: the imported sound when there is one, else the
 * bundled rest_over.wav.
 */
export async function playRestOver(custom?: string | null): Promise<void> {
  try {
    await stopRestOver();
    const source =
      custom == null || custom.length === 0
        ? // eslint-disable-next-line @typescript-eslint/no-require-imports
          (require('../../assets/rest_over.wav') as number)
        : { uri: custom };
    const { sound: s } = await Audio.Sound.createAsync(source, { shouldPlay: true, volume: 1 });
    sound = s;
    s.setOnPlaybackStatusUpdate((st) => {
      if ('didJustFinish' in st && st.didJustFinish) void stopRestOver();
    });
  } catch {
    // Dart debugPrints and carries on: a missing chime must not break the set.
  }
}

/** Dart RestAlarm.stopSound. */
export async function stopRestOver(): Promise<void> {
  const s = sound;
  sound = null;
  if (s == null) return;
  try {
    await s.stopAsync();
  } catch {
    // already stopped
  }
  try {
    await s.unloadAsync();
  } catch {
    // already gone
  }
}
