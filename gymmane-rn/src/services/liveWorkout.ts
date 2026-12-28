/**
 * The ongoing workout notification's text, ported from
 * lib/services/live_workout.dart's _push().
 *
 * Dart's version also drives a custom RemoteViews layout, progress segments
 * and action buttons; this covers the part the standard notification template
 * can show — which exercise you are on, which set is next, and how far through
 * the session you are.
 */
import { t } from '../i18n/i18n';
import type { LiveContent } from '../platform/liveWorkout';

export type LiveSet = {
  done: boolean;
  reps: number;
  /** Already-formatted "60 kg" / "132 lb", or null for a reps-only lift. */
  weightLabel: string | null;
  /** Already-formatted label for a timed or distance set, or null. */
  loggedLabel: string | null;
};

/**
 * Dart _push's detail line. Kept pure so the branches can be tested without a
 * device or a store.
 */
export function liveContent(args: {
  paused: boolean;
  exerciseName: string | null;
  sets: readonly LiveSet[];
  index: number;
  total: number;
  resting?: boolean;
  hasNextExercise?: boolean;
}): LiveContent {
  const { paused, exerciseName, sets, index, total } = args;

  // Dart: `ex == null ? 'GymMane' : t.catalogName(...)`.
  const title = exerciseName ?? 'GymMane';

  let text: string;
  if (paused) {
    // Dart: titleCase(t.paused) — the string is already upper case here.
    text = titleCase(t('paused'));
  } else if (exerciseName == null) {
    text = '';
  } else {
    const pending = sets.findIndex((s) => !s.done);
    if (pending < 0) {
      text = t('liveAllDone');
    } else {
      const s = sets[pending]!;
      const load =
        s.loggedLabel != null
          ? s.loggedLabel
          : s.weightLabel == null
            ? `${s.reps} ${t('repsCol').toLowerCase()}`
            : `${s.reps} × ${s.weightLabel}`;
      text = `${t('liveSet', { n: pending + 1, total: sets.length })} · ${load}`;
    }
  }

  // Dart setSubText: "${index + 1}/$total", and nothing when there is no list.
  const sub = total > 0 ? `${Math.min(index, total - 1) + 1}/${total}` : null;

  const pending = sets.findIndex((s) => !s.done);
  return {
    title,
    text,
    sub,
    paused,
    actions: liveActions({
      paused,
      resting: args.resting === true,
      hasPendingSet: pending >= 0,
      hasNextExercise: args.hasNextExercise === true,
    }),
  };
}

/** Dart ui_kit titleCase, for the one place _push uses it. */
export function titleCase(s: string): string {
  if (s.length === 0) return s;
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

/** One action button, matching Dart's (id, label) records. */
export type LiveAction = { id: string; label: string };

/**
 * Dart _push's action list, in its exact order and with its exact glyphs:
 *
 *   paused            -> [pause "▶  Resume"]
 *   resting           -> [add "+15 s", skip "Skip rest  ›", pause "❚❚  Pause"]
 *   a set still to do -> [done "✓  Set done", pause]
 *   otherwise, next   -> [next "Next  ›", pause]
 *   nothing left      -> [pause]
 */
export function liveActions(args: {
  paused: boolean;
  resting: boolean;
  hasPendingSet: boolean;
  hasNextExercise: boolean;
}): LiveAction[] {
  const { paused, resting, hasPendingSet, hasNextExercise } = args;
  if (paused) return [{ id: 'pause', label: `▶  ${t('liveResume')}` }];

  const out: LiveAction[] = [];
  if (resting) {
    out.push({ id: 'add', label: '+15 s' });
    out.push({ id: 'skip', label: `${t('liveSkipRest')}  ›` });
  } else if (hasPendingSet) {
    out.push({ id: 'done', label: `✓  ${t('liveDoneSet')}` });
  } else if (hasNextExercise) {
    out.push({ id: 'next', label: `${t('liveNext')}  ›` });
  }
  out.push({ id: 'pause', label: `❚❚  ${t('livePause')}` });
  return out;
}
