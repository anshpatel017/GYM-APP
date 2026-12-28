import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';

/**
 * Dart's manual sessions in workout_state.dart: logging a workout for a day
 * gone by. `WorkoutSession.manual` and `loggedAt` round-tripped in RN's blob
 * but nothing ever set them, so the whole feature was dark - the Progress
 * day sheet had no way in and the session had no clock to fill in.
 */
const BENCH = 'EIeI8Vf';
const PAST = new Date(2026, 9, 7); // 7 October 2026

beforeEach(() => {
  store.setState({
    route: 'home',
    routeStack: [],
    data: loadGymData({}),
    rawDoc: {},
    logDay: null,
    manualSec: 0,
    sessionPaused: false,
    sessionPausedSec: 0,
    sessionLocked: false,
  });
});

function logFor(day: Date): void {
  store.getState().startPicking(day);
  store.getState().startSession([BENCH]);
}

describe('starting one', () => {
  test('a day marks the session manual and stamps it at noon', () => {
    logFor(PAST);
    const live = store.getState().data!.collections.live!;
    expect(live.manual).toBe(true);
    expect(live.loggedAt?.getFullYear()).toBe(2026);
    expect(live.loggedAt?.getMonth()).toBe(9);
    expect(live.loggedAt?.getDate()).toBe(7);
    expect(live.loggedAt?.getHours()).toBe(12);
  });

  test('its clock never runs', () => {
    logFor(PAST);
    expect(store.getState().sessionStartedMs).toBeNull();
    expect(store.getState().sessionElapsedSec()).toBe(0);
  });

  test('and the start countdown is skipped', () => {
    const d = store.getState().data!;
    d.settings.startCountdown = true;
    logFor(PAST);
    expect(store.getState().countdownUntil).toBeNull();
  });

  test('a live session is neither manual nor stamped', () => {
    store.getState().startSession([BENCH]);
    const live = store.getState().data!.collections.live!;
    expect(live.manual).toBe(false);
    expect(live.loggedAt).toBeNull();
    expect(store.getState().sessionStartedMs).not.toBeNull();
  });

  test('the day is used once and then cleared', () => {
    logFor(PAST);
    expect(store.getState().logDay).toBeNull();
  });
});

describe('the start time and the duration', () => {
  test('start and end are the same until a duration is set', () => {
    logFor(PAST);
    const start = store.getState().manualStart()!;
    expect(start.getHours()).toBe(12);
    expect(store.getState().manualMinutes()).toBe(0);
  });

  test('setting the duration moves the end, not the start', () => {
    logFor(PAST);
    const before = store.getState().manualStart()!;
    store.getState().setManualMinutes(45);
    expect(store.getState().manualMinutes()).toBe(45);
    const after = store.getState().manualStart()!;
    expect(after.getTime()).toBe(before.getTime());
    expect(store.getState().data!.collections.live!.loggedAt!.getHours()).toBe(12);
    expect(store.getState().data!.collections.live!.loggedAt!.getMinutes()).toBe(45);
  });

  test('setting the start keeps the duration', () => {
    logFor(PAST);
    store.getState().setManualMinutes(60);
    store.getState().setManualStart(7 * 60 + 30); // 07:30
    const start = store.getState().manualStart()!;
    expect(start.getHours()).toBe(7);
    expect(start.getMinutes()).toBe(30);
    expect(store.getState().manualMinutes()).toBe(60);
    // Still the same day.
    expect(start.getDate()).toBe(7);
  });

  test('a duration is clamped to a day', () => {
    logFor(PAST);
    store.getState().setManualMinutes(5000);
    expect(store.getState().manualMinutes()).toBe(24 * 60);
    store.getState().setManualMinutes(-5);
    expect(store.getState().manualMinutes()).toBe(0);
  });

  test('a live session has no manual start to read', () => {
    store.getState().startSession([BENCH]);
    expect(store.getState().manualStart()).toBeNull();
  });
});

describe('filing it', () => {
  test('lands on the chosen day with the duration you set', () => {
    logFor(PAST);
    store.getState().setManualStart(18 * 60);
    store.getState().setManualMinutes(50);
    store.getState().toggleSet(0, 0);
    store.getState().finishSession();

    const sessions = store.getState().data!.collections.sessions;
    expect(sessions).toHaveLength(1);
    const logged = sessions[0]!;
    expect(logged.date.getFullYear()).toBe(2026);
    expect(logged.date.getMonth()).toBe(9);
    expect(logged.date.getDate()).toBe(7);
    expect(logged.durationSec).toBe(50 * 60);
  });
});
