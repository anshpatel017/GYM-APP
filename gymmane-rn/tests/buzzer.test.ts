/**
 * Dart parity for the buzz waveform and the fireNow style branching.
 * The pattern must match MainActivity.buzz()'s
 * VibrationEffect.createWaveform(longArrayOf(0, 350, 180, 350, 180, 600), -1).
 */
import { BUZZ_PATTERN } from '../src/platform/buzzer';
import { REST_VIBRATION_PATTERN } from '../src/services/restAlarm';

describe('BUZZ_PATTERN', () => {
  it('matches Dart’s waveform exactly', () => {
    expect(BUZZ_PATTERN).toEqual([0, 350, 180, 350, 180, 600]);
  });

  it('is the same pattern the notification channel declares', () => {
    // Dart uses one _pattern for both the channel and the native buzz.
    expect(BUZZ_PATTERN).toEqual(REST_VIBRATION_PATTERN);
  });

  it('is a valid waveform: starts with no delay and alternates on/off', () => {
    expect(BUZZ_PATTERN[0]).toBe(0);
    expect(BUZZ_PATTERN.length % 2).toBe(0);
    expect(BUZZ_PATTERN.every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
  });
});
