/**
 * Dart parity for the rest-timer channels (lib/services/rest_alarm.dart's
 * switch on `style`) and the alarm-style setter.
 */
import {
  REST_VIBRATION_PATTERN,
  channelFor,
  currentAlarmStyle,
  resetRestAlarmForTests,
  setAlarmStyle,
} from '../src/services/restAlarm';

beforeEach(() => resetRestAlarmForTests());

describe('channelFor', () => {
  it('uses a separate channel per style, as Dart does', () => {
    expect(channelFor('loud').id).toBe('rest_timer');
    expect(channelFor('quiet').id).toBe('rest_timer_quiet');
    expect(channelFor('vibrate').id).toBe('rest_timer_vibrate');
  });

  it('falls back to the loud channel for anything unrecognised, as Dart’s default arm does', () => {
    expect(channelFor('nonsense').id).toBe('rest_timer');
    expect(channelFor('').id).toBe('rest_timer');
  });

  it('keeps every channel at max importance', () => {
    for (const style of ['loud', 'quiet', 'vibrate']) {
      expect(channelFor(style).importance).toBe('max');
    }
  });

  it('silences only the vibrate style', () => {
    expect(channelFor('loud').sound).toBe(true);
    expect(channelFor('quiet').sound).toBe(true);
    expect(channelFor('vibrate').sound).toBe(false);
  });

  it('carries Dart’s vibration pattern on the two styles that declare one', () => {
    expect(REST_VIBRATION_PATTERN).toEqual([0, 350, 180, 350, 180, 600]);
    expect(channelFor('quiet').vibrationPattern).toEqual(REST_VIBRATION_PATTERN);
    expect(channelFor('vibrate').vibrationPattern).toEqual(REST_VIBRATION_PATTERN);
    // Dart's loud arm sets no vibrationPattern; it leans on the alarm category.
    expect(channelFor('loud').vibrationPattern).toBeUndefined();
  });
});

describe('setAlarmStyle', () => {
  it('accepts the three Dart styles', () => {
    setAlarmStyle('loud');
    expect(currentAlarmStyle()).toBe('loud');
    setAlarmStyle('vibrate');
    expect(currentAlarmStyle()).toBe('vibrate');
    setAlarmStyle('quiet');
    expect(currentAlarmStyle()).toBe('quiet');
  });

  it('falls back to quiet, the settings default, for junk', () => {
    setAlarmStyle('loud');
    setAlarmStyle('something-else');
    expect(currentAlarmStyle()).toBe('quiet');
  });
});
