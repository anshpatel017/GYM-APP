/**
 * Then-vs-now photo comparison, ported from the compare half of
 * lib/state/timeline_state.dart (timelineAsc, comparePair, compareDays,
 * compareWeightDelta, posesWithBoth).
 *
 * Kept pure so the pairing and pose logic can be tested without a screen or
 * a media store — the photos themselves are the only part that needs a device.
 */
import { kPoses, type ProgressEntry } from '../models/progressShot';
import { daysBetween } from '../utils/num';

/** Dart timelineAsc: the timeline is held newest-first, this is oldest-first. */
export function timelineAsc(shots: readonly ProgressEntry[]): ProgressEntry[] {
  return [...shots].sort((a, b) => a.date.getTime() - b.date.getTime());
}

/**
 * Dart comparePair: the two entries being compared. Needs at least two
 * entries; an id that no longer resolves falls back to the oldest for `from`
 * and the newest for `to`, which is how Dart recovers after a delete.
 */
export function comparePair(
  shots: readonly ProgressEntry[],
  fromId: string | null,
  toId: string | null,
): { from: ProgressEntry; to: ProgressEntry } | null {
  const asc = timelineAsc(shots);
  if (asc.length < 2) return null;
  const byId = (id: string | null): ProgressEntry | undefined =>
    id == null ? undefined : asc.find((e) => e.id === id);
  return {
    from: byId(fromId) ?? (asc[0] as ProgressEntry),
    to: byId(toId) ?? (asc[asc.length - 1] as ProgressEntry),
  };
}

/** Dart compareDays: always positive, so picking them the other way round reads the same. */
export function compareDays(pair: { from: ProgressEntry; to: ProgressEntry } | null): number {
  if (pair == null) return 0;
  return Math.abs(daysBetween(pair.from.date, pair.to.date));
}

/**
 * Dart compareWeightDelta: the bodyweight change in display units, to one
 * decimal. Null unless both entries carry a weight — Dart hides the line
 * rather than showing a delta against a missing number.
 */
export function compareWeightDelta(
  pair: { from: ProgressEntry; to: ProgressEntry } | null,
  toDisplayWeight: (kg: number) => number,
): number | null {
  const a = pair?.from.weightKg;
  const b = pair?.to.weightKg;
  if (a == null || b == null) return null;
  return Math.round((toDisplayWeight(b) - toDisplayWeight(a)) * 10) / 10;
}

/**
 * Dart posesWithBoth: only a pose shot on *both* days can be compared, in
 * kPoses order. An empty list means the pair has no pose in common, and Dart
 * then falls back to each entry's first photo.
 */
export function posesWithBoth(
  pair: { from: ProgressEntry; to: ProgressEntry } | null,
): string[] {
  if (pair == null) return [];
  return kPoses.filter((p) => pair.from.shot(p) != null && pair.to.shot(p) != null);
}

/**
 * Dart _shot's choice of file: the named pose, or — when no pose is in common
 * — that entry's first photo. Null when the entry has no photo at all.
 */
export function shotFileFor(entry: ProgressEntry, pose: string | null): string | null {
  if (pose == null) return entry.media[0] ?? null;
  return entry.shot(pose);
}

/**
 * Dart goCompare's seeding: the pose only moves if the current one is not in
 * the pair, and the ids are only filled when unset.
 */
export function seedCompare(
  shots: readonly ProgressEntry[],
  current: { fromId: string | null; toId: string | null; pose: string },
): { fromId: string | null; toId: string | null; pose: string } | null {
  const pair = comparePair(shots, current.fromId, current.toId);
  if (pair == null) return null;
  const poses = posesWithBoth(pair);
  return {
    fromId: current.fromId ?? pair.from.id,
    toId: current.toId ?? pair.to.id,
    pose: poses.length > 0 && !poses.includes(current.pose) ? (poses[0] as string) : current.pose,
  };
}

/**
 * Dart `_track`'s spot maths: where each entry sits on the rail between the
 * two shots being compared, as 0..1.
 *
 * Entries outside the pair are dropped — the rail only spans from one shot to
 * the other — and a pair taken on the same day collapses to a single spot at
 * the start rather than dividing by a zero span.
 */
export function trackSpots(dates: readonly Date[], from: Date, to: Date): number[] {
  const span = Math.abs(to.getTime() - from.getTime());
  const lo = Math.min(from.getTime(), to.getTime());
  const hi = Math.max(from.getTime(), to.getTime());
  const out: number[] = [];
  for (const d of dates) {
    const t = d.getTime();
    if (t < lo || t > hi) continue;
    out.push(span === 0 ? 0 : (t - from.getTime()) / span);
  }
  return out;
}
