/**
 * Dart parity for lib/services/alarm_store.dart's naming and limits.
 */
import {
  AUDIO_EXTENSIONS,
  MAX_ALARM_SECONDS,
  alarmExt,
  isSupportedAudio,
  newAlarmName,
} from '../src/media/alarmNaming';

describe('alarmExt', () => {
  it('lowercases, and falls back to Dart’s mp3 when there is none', () => {
    expect(alarmExt('/a/Bell.WAV')).toBe('wav');
    expect(alarmExt('/a/noext')).toBe('mp3');
    expect(alarmExt('/a/trailing.')).toBe('mp3');
  });
});

describe('isSupportedAudio', () => {
  it('accepts every extension Dart lists', () => {
    for (const ext of AUDIO_EXTENSIONS) expect(isSupportedAudio(`sound.${ext}`)).toBe(true);
  });

  it('rejects things that are not audio', () => {
    expect(isSupportedAudio('plan.json')).toBe(false);
    expect(isSupportedAudio('shot.jpg')).toBe(false);
    expect(isSupportedAudio('clip.mp4')).toBe(false);
  });
});

describe('newAlarmName', () => {
  it('keeps Dart’s alarm-<millis>.<ext> shape', () => {
    expect(newAlarmName('/tmp/Bell.WAV', 1764000000000)).toBe('alarm-1764000000000.wav');
  });

  it('uses the mp3 fallback for an extensionless pick', () => {
    expect(newAlarmName('/tmp/sound', 1)).toBe('alarm-1.mp3');
  });
});

describe('the 15 second cap', () => {
  it('matches Dart’s AlarmStore.maxDuration', () => {
    expect(MAX_ALARM_SECONDS).toBe(15);
  });
});
