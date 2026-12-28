/**
 * Keeps the screen on during a live workout.
 *
 * Ports lib/services/screen_awake.dart + the call in main.dart:
 *
 *   final live = fit.isSessionActive && fit.session?.manual == false;
 *   ScreenAwake.keepOn(fit.keepScreenOn && live);
 *
 * where isSessionActive is `route == 'session' && session != null &&
 * !session.complete` (workout_state.dart). Dart guards on a `_last` field so
 * the platform channel is only poked when the answer changes, and resets that
 * field on failure so a later call retries; both are kept here.
 *
 * Dart's ScreenAwake also has a dim() for the Wear OS shell. There is no Wear
 * surface in the RN port, so it is not ported.
 */
import { setKeepAwake } from '../platform/keepAwake';

/** Our own tag, so we never release a lock another part of the app took. */
const TAG = 'gymmane-session';

let last: boolean | null = null;

/** Dart ScreenAwake.keepOn. */
export async function keepScreenOn(on: boolean): Promise<void> {
  if (last === on) return;
  last = on;
  try {
    await setKeepAwake(on, TAG);
  } catch {
    // Dart clears _last on failure so the next change tries again rather than
    // believing a lock it never got.
    last = null;
  }
}

/**
 * Dart's condition, pulled out so it can be tested without a device.
 * `live` is data.collections.live — null when there is no session.
 */
export function shouldKeepScreenOn(args: {
  route: string;
  live: { complete: boolean; manual: boolean } | null | undefined;
  keepScreenOn: boolean;
}): boolean {
  const { route, live, keepScreenOn: setting } = args;
  // Dart isSessionActive.
  const active = route === 'session' && live != null && !live.complete;
  // Dart `fit.session?.manual == false`: a manual (back-logged) session is
  // typing, not training, so the screen is allowed to sleep.
  return setting && active && live!.manual === false;
}

/** Test seam: forget the deduped last value. */
export function resetScreenAwakeForTests(): void {
  last = null;
}
