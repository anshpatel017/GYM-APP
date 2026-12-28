/**
 * Dart parity for the keep-awake condition (main.dart _sessionSideEffects +
 * workout_state.dart isSessionActive):
 *
 *   isSessionActive = route == 'session' && session != null && !session.complete
 *   keepOn(fit.keepScreenOn && isSessionActive && session?.manual == false)
 */
import { shouldKeepScreenOn } from '../src/services/screenAwake';

const live = (over: Partial<{ complete: boolean; manual: boolean }> = {}) => ({
  complete: false,
  manual: false,
  ...over,
});

describe('shouldKeepScreenOn', () => {
  it('holds the screen on during a live session on the session route', () => {
    expect(
      shouldKeepScreenOn({ route: 'session', live: live(), keepScreenOn: true }),
    ).toBe(true);
  });

  it('respects the setting being off', () => {
    expect(
      shouldKeepScreenOn({ route: 'session', live: live(), keepScreenOn: false }),
    ).toBe(false);
  });

  it('lets the screen sleep with no session', () => {
    expect(shouldKeepScreenOn({ route: 'session', live: null, keepScreenOn: true })).toBe(false);
    expect(
      shouldKeepScreenOn({ route: 'session', live: undefined, keepScreenOn: true }),
    ).toBe(false);
  });

  it('lets the screen sleep once the session is complete', () => {
    expect(
      shouldKeepScreenOn({ route: 'session', live: live({ complete: true }), keepScreenOn: true }),
    ).toBe(false);
  });

  it('lets the screen sleep for a manual (back-logged) session', () => {
    expect(
      shouldKeepScreenOn({ route: 'session', live: live({ manual: true }), keepScreenOn: true }),
    ).toBe(false);
  });

  it('lets the screen sleep away from the session route', () => {
    for (const route of ['home', 'progress', 'library', 'profile', 'finish']) {
      expect(shouldKeepScreenOn({ route, live: live(), keepScreenOn: true })).toBe(false);
    }
  });
});
