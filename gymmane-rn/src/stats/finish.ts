/**
 * Post-workout summary, ported from the finish hero in lib/screens/session_screen.dart
 * and finishHeadline/finishBody in lib/l10n/l10n.dart. Precedence for the
 * headline: a new PR, then the weekly goal, then a streak of 3+, else default.
 */
import type { GymData } from '../persistence/gymData';
import { allExercises, modeOf } from '../catalog/library';
import { clearsLevel, kProgressions, levelUpReps, nextStepOf } from '../catalog/progressions';
import type { LoggedExercise, LoggedSession } from '../models/workout';
import { sessionsThisWeek } from './stats';
import { streak as streakOf, weeklyTarget } from '../state/selectors';

export interface FinishSummary {
  prs: number;
  streak: number;
  goalHit: boolean;
  volumeKg: number;
  sets: number;
  durationSec: number;
  /**
   * Dart summaryVsLast: the volume of the most recent earlier session that
   * shared an exercise with this one, so the finish screen can say how this
   * one compares. Null when there is no such session -- the first time you
   * have logged these exercises.
   */
  vsLastKg: number | null;
  headlineKey: string;
  bodyKey: string;
}

/** Dart summaryLevelUp: the step up this workout earned, if any. */
export interface LevelUpOffer {
  from: string;
  to: string;
  reps: number;
  /** What levelSeen held before the offer quietened it, for releaseLevel. */
  quietBefore: number;
}

/** Dart _levelQuiet / _levelLater, in milliseconds. */
export const LEVEL_QUIET_MS = 7 * 24 * 60 * 60 * 1000;
export const LEVEL_LATER_MS = 21 * 24 * 60 * 60 * 1000;

/**
 * Dart _offerLevelUp: after a workout, look for an exercise you have now
 * cleared twice in a row and offer the next step up. The hardest step in a
 * chain wins, anything you are already doing is skipped, and an offer stays
 * quiet for a week once it has been made.
 */
export function offerLevelUp(
  data: GymData,
  entry: LoggedSession,
  now: number = Date.now(),
): LevelUpOffer | null {
  if (!data.settings.levelHints) return null;
  const all = allExercises(data);
  const byId = new Map(all.map((e) => [e.id, e]));
  const done = new Set(entry.exercises.map((e) => e.id));
  let best: LevelUpOffer | null = null;
  let bestStep = -1;

  for (const e of entry.exercises) {
    const next = nextStepOf(e.id);
    if (next == null || done.has(next)) continue;
    if (data.settings.levelStay.includes(e.id)) continue;
    if (data.settings.archived.includes(next)) continue;
    if ((data.settings.levelSeen[e.id] ?? 0) > now) continue;
    if (modeOf(data, e.id) !== '') continue;
    if (byId.get(e.id) == null || byId.get(next) == null) continue;
    const reps = levelUpReps(e.id);
    if (!clearsLevel(e.sets, reps)) continue;

    // Dart: the step before this one has to have cleared it too.
    let before: LoggedExercise | null = null;
    for (let i = data.collections.sessions.length - 1; i >= 0; i--) {
      const s2 = data.collections.sessions[i];
      if (s2 == null || s2 === entry) continue;
      for (const x of s2.exercises) if (x.id === e.id) before = x;
      if (before != null) break;
    }
    if (before == null || !clearsLevel(before.sets, reps)) continue;

    const chain = kProgressions.find((ch) => ch.includes(e.id));
    const step = chain == null ? -1 : chain.indexOf(e.id);
    if (step > bestStep) {
      bestStep = step;
      best = { from: e.id, to: next, reps, quietBefore: data.settings.levelSeen[e.id] ?? 0 };
    }
  }
  return best;
}

/** Best working-set weight for an exercise across the given sessions. */
function bestWeight(sessions: readonly LoggedSession[], exId: string): number {
  let best = 0;
  for (const s of sessions) {
    for (const e of s.exercises) {
      if (e.id !== exId) continue;
      for (const set of e.workingSets) if (set.weight > best) best = set.weight;
    }
  }
  return best;
}

/** How many exercises in `session` beat their previous best weight. */
export function newRecordCount(previous: readonly LoggedSession[], session: LoggedSession): number {
  let count = 0;
  for (const e of session.exercises) {
    const now = e.workingSets.reduce((m, s) => (s.weight > m ? s.weight : m), 0);
    if (now > 0 && now > bestWeight(previous, e.id)) count++;
  }
  return count;
}

/**
 * Dart's `summaryVsLast`: walk back from the newest session, skipping this
 * one, and take the volume of the first that shares any exercise. Comparing
 * against a session with nothing in common would not mean anything.
 */
export function vsLastVolume(
  all: readonly LoggedSession[],
  session: LoggedSession,
): number | null {
  const ids = new Set(session.exercises.map((e) => e.id));
  for (let i = all.length - 1; i >= 0; i--) {
    const s = all[i] as LoggedSession;
    if (s === session) continue;
    if (s.exercises.some((e) => ids.has(e.id))) return s.volume;
  }
  return null;
}

export function summarizeFinish(data: GymData, session: LoggedSession, now?: Date): FinishSummary {
  const all = data.collections.sessions;
  const previous = all.filter((s) => s !== session);
  const prs = newRecordCount(previous, session);
  const streak = streakOf(data, now);
  const goalHit = sessionsThisWeek(all, data.settings.weekStartDay) >= weeklyTarget(data);

  const headlineKey =
    prs > 0
      ? 'finishHeadlinePr'
      : goalHit
        ? 'finishHeadlineGoal'
        : streak >= 3
          ? 'finishHeadlineStreak'
          : 'finishHeadlineDefault';
  const bodyKey =
    prs > 0
      ? 'finishBodyPr'
      : goalHit
        ? 'finishBodyGoal'
        : streak >= 3
          ? 'finishBodyStreak'
          : 'finishBodyDefault';

  return {
    prs,
    streak,
    goalHit,
    volumeKg: session.volume,
    sets: session.setCount,
    durationSec: session.durationSec,
    vsLastKg: vsLastVolume(all, session),
    headlineKey,
    bodyKey,
  };
}
