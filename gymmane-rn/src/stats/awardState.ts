/** Live award values + earned state, ported from awardValue in lib/state/awards_state.dart. */
import type { GymData } from '../persistence/gymData';
import {
  AWARD_LINES,
  AWARD_NAMES,
  AwardId,
  type AwardMetric,
  awardGoal,
  awardMetric,
  awardProgress,
  hasAward,
  kAwardOrder,
} from '../catalog/awards';
import { personalRecords, totalHours, totalSets, totalVolumeKg } from './stats';
import { streak } from '../state/selectors';

/** The current running total that feeds an award metric. */
export function awardValueFor(data: GymData, metric: AwardMetric, now?: Date): number {
  const sessions = data.collections.sessions;
  switch (metric) {
    case 'onboarded':
      return data.settings.onboarded ? 1 : 0;
    case 'routines':
      return data.collections.routines.length;
    case 'records':
      return personalRecords(sessions).length;
    case 'streak':
      return streak(data, now);
    case 'sessions':
      return sessions.length;
    case 'volumeKg':
      return totalVolumeKg(sessions);
    case 'sets':
      return totalSets(sessions);
    case 'hours':
      return totalHours(sessions);
  }
}

export interface AwardState {
  id: AwardId;
  name: string;
  line: string;
  value: number;
  goal: number;
  progress: number;
  earned: boolean;
  /** When it was earned (from settings.awards), if recorded. */
  date: Date | null;
}

/**
 * Dart `medalShort`: 1,200 reads as "1.2k" so a goal fits under a medal.
 * A round thousand drops its decimal, as Dart's `v % 1000 == 0` does.
 */
export function medalShort(v: number): string {
  const n = Math.round(v);
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
}

/** All 20 awards in enum order, with live value/progress/earned. */
export function awardsList(data: GymData, now?: Date): AwardState[] {
  return kAwardOrder.map((id) => {
    const value = awardValueFor(data, awardMetric(id), now);
    const recorded = data.settings.awards[id] ?? null;
    return {
      id,
      name: AWARD_NAMES[id],
      line: AWARD_LINES[id],
      value,
      goal: awardGoal(id),
      progress: awardProgress(value, id),
      earned: recorded != null || hasAward(value, id),
      date: recorded,
    };
  });
}

/**
 * Dart unseenAwards: medals won but not yet looked at, in enum order. The
 * medal rail puts an accent dot on these, and turning gamification off
 * clears them.
 */
export function unseenAwards(data: GymData): AwardId[] {
  const seen = new Set(data.settings.awardsSeen);
  return kAwardOrder.filter((a) => data.settings.awards[a] != null && !seen.has(a));
}

export function awardCount(data: GymData, now?: Date): number {
  return awardsList(data, now).filter((a) => a.earned).length;
}
