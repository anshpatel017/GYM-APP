/* AUTO-GENERATED — do not edit by hand.
 * The medal artwork from assets/badges, one require() per file so Metro
 * packages them as assets (Flutter loads the same .webp images). */
import { type AwardId } from './awards';

export const MEDAL_ON: Record<string, number> = {
  'firstStep': require('../../assets/badges/firstStep.webp'),
  'firstWorkout': require('../../assets/badges/firstWorkout.webp'),
  'firstRoutine': require('../../assets/badges/firstRoutine.webp'),
  'firstRecord': require('../../assets/badges/firstRecord.webp'),
  'streak3': require('../../assets/badges/streak3.webp'),
  'streak7': require('../../assets/badges/streak7.webp'),
  'workouts10': require('../../assets/badges/workouts10.webp'),
  'tonne1': require('../../assets/badges/tonne1.webp'),
  'sets100': require('../../assets/badges/sets100.webp'),
  'hours10': require('../../assets/badges/hours10.webp'),
  'workouts50': require('../../assets/badges/workouts50.webp'),
  'tonnes10': require('../../assets/badges/tonnes10.webp'),
  'hours50': require('../../assets/badges/hours50.webp'),
  'streak30': require('../../assets/badges/streak30.webp'),
  'sets1000': require('../../assets/badges/sets1000.webp'),
  'workouts100': require('../../assets/badges/workouts100.webp'),
  'hours100': require('../../assets/badges/hours100.webp'),
  'streak100': require('../../assets/badges/streak100.webp'),
  'tonnes100': require('../../assets/badges/tonnes100.webp'),
  'workouts365': require('../../assets/badges/workouts365.webp'),
};

export const MEDAL_OFF: Record<string, number> = {
  'firstStep': require('../../assets/badges/firstStep_off.webp'),
  'firstWorkout': require('../../assets/badges/firstWorkout_off.webp'),
  'firstRoutine': require('../../assets/badges/firstRoutine_off.webp'),
  'firstRecord': require('../../assets/badges/firstRecord_off.webp'),
  'streak3': require('../../assets/badges/streak3_off.webp'),
  'streak7': require('../../assets/badges/streak7_off.webp'),
  'workouts10': require('../../assets/badges/workouts10_off.webp'),
  'tonne1': require('../../assets/badges/tonne1_off.webp'),
  'sets100': require('../../assets/badges/sets100_off.webp'),
  'hours10': require('../../assets/badges/hours10_off.webp'),
  'workouts50': require('../../assets/badges/workouts50_off.webp'),
  'tonnes10': require('../../assets/badges/tonnes10_off.webp'),
  'hours50': require('../../assets/badges/hours50_off.webp'),
  'streak30': require('../../assets/badges/streak30_off.webp'),
  'sets1000': require('../../assets/badges/sets1000_off.webp'),
  'workouts100': require('../../assets/badges/workouts100_off.webp'),
  'hours100': require('../../assets/badges/hours100_off.webp'),
  'streak100': require('../../assets/badges/streak100_off.webp'),
  'tonnes100': require('../../assets/badges/tonnes100_off.webp'),
  'workouts365': require('../../assets/badges/workouts365_off.webp'),
};

/** Dart medalAsset / medalOffAsset. */
export function medalAsset(id: AwardId, locked: boolean): number | undefined {
  return locked ? MEDAL_OFF[id] : MEDAL_ON[id];
}
