/** Awards, ported from lib/state/awards_state.dart (enum order + goals + value source). */

export enum AwardId {
  firstStep = 'firstStep',
  firstWorkout = 'firstWorkout',
  firstRoutine = 'firstRoutine',
  firstRecord = 'firstRecord',
  streak3 = 'streak3',
  streak7 = 'streak7',
  workouts10 = 'workouts10',
  tonne1 = 'tonne1',
  sets100 = 'sets100',
  hours10 = 'hours10',
  workouts50 = 'workouts50',
  tonnes10 = 'tonnes10',
  hours50 = 'hours50',
  streak30 = 'streak30',
  sets1000 = 'sets1000',
  workouts100 = 'workouts100',
  hours100 = 'hours100',
  streak100 = 'streak100',
  tonnes100 = 'tonnes100',
  workouts365 = 'workouts365',
}

/** The 20 awards, in the exact order the Flutter enum declares them. */
export const kAwardOrder: readonly AwardId[] = [
  AwardId.firstStep,
  AwardId.firstWorkout,
  AwardId.firstRoutine,
  AwardId.firstRecord,
  AwardId.streak3,
  AwardId.streak7,
  AwardId.workouts10,
  AwardId.tonne1,
  AwardId.sets100,
  AwardId.hours10,
  AwardId.workouts50,
  AwardId.tonnes10,
  AwardId.hours50,
  AwardId.streak30,
  AwardId.sets1000,
  AwardId.workouts100,
  AwardId.hours100,
  AwardId.streak100,
  AwardId.tonnes100,
  AwardId.workouts365,
];

export function awardGoal(id: AwardId): number {
  switch (id) {
    case AwardId.firstStep:
    case AwardId.firstWorkout:
    case AwardId.firstRoutine:
    case AwardId.firstRecord:
      return 1;
    case AwardId.streak3:
      return 3;
    case AwardId.streak7:
      return 7;
    case AwardId.streak30:
      return 30;
    case AwardId.streak100:
      return 100;
    case AwardId.workouts10:
      return 10;
    case AwardId.workouts50:
      return 50;
    case AwardId.workouts100:
      return 100;
    case AwardId.workouts365:
      return 365;
    case AwardId.tonne1:
      return 1000;
    case AwardId.tonnes10:
      return 10000;
    case AwardId.tonnes100:
      return 100000;
    case AwardId.sets100:
      return 100;
    case AwardId.sets1000:
      return 1000;
    case AwardId.hours10:
      return 10;
    case AwardId.hours50:
      return 50;
    case AwardId.hours100:
      return 100;
  }
}

/** Which running total feeds each award (see awardValue in the Flutter source). */
export type AwardMetric =
  | 'onboarded'
  | 'routines'
  | 'records'
  | 'streak'
  | 'sessions'
  | 'volumeKg'
  | 'sets'
  | 'hours';

export function awardMetric(id: AwardId): AwardMetric {
  switch (id) {
    case AwardId.firstStep:
      return 'onboarded';
    case AwardId.firstRoutine:
      return 'routines';
    case AwardId.firstRecord:
      return 'records';
    case AwardId.streak3:
    case AwardId.streak7:
    case AwardId.streak30:
    case AwardId.streak100:
      return 'streak';
    case AwardId.firstWorkout:
    case AwardId.workouts10:
    case AwardId.workouts50:
    case AwardId.workouts100:
    case AwardId.workouts365:
      return 'sessions';
    case AwardId.tonne1:
    case AwardId.tonnes10:
    case AwardId.tonnes100:
      return 'volumeKg';
    case AwardId.sets100:
    case AwardId.sets1000:
      return 'sets';
    case AwardId.hours10:
    case AwardId.hours50:
    case AwardId.hours100:
      return 'hours';
  }
}

/** Dart: awardProgress = (value / goal).clamp(0, 1). */
export function awardProgress(value: number, id: AwardId): number {
  return Math.min(Math.max(value / awardGoal(id), 0), 1);
}

export function hasAward(value: number, id: AwardId): boolean {
  return value >= awardGoal(id);
}

/** English award names, from app_en.arb (awardXName). */
export const AWARD_NAMES: Record<AwardId, string> = {
  [AwardId.firstStep]: 'First step',
  [AwardId.firstWorkout]: 'First workout',
  [AwardId.firstRoutine]: 'First routine',
  [AwardId.firstRecord]: 'First record',
  [AwardId.streak3]: 'Three in a row',
  [AwardId.streak7]: 'Seven days',
  [AwardId.workouts10]: 'Ten workouts',
  [AwardId.tonne1]: 'One tonne',
  [AwardId.sets100]: 'One hundred sets',
  [AwardId.hours10]: 'Ten hours',
  [AwardId.workouts50]: 'Fifty workouts',
  [AwardId.tonnes10]: 'Ten tonnes',
  [AwardId.hours50]: 'Fifty hours',
  [AwardId.streak30]: 'Thirty days',
  [AwardId.sets1000]: 'A thousand sets',
  [AwardId.workouts100]: 'One hundred workouts',
  [AwardId.hours100]: 'One hundred hours',
  [AwardId.streak100]: 'One hundred days',
  [AwardId.tonnes100]: 'One hundred tonnes',
  [AwardId.workouts365]: 'Three hundred and sixty-five',
};

/** English award descriptions, from app_en.arb (awardXLine). */
export const AWARD_LINES: Record<AwardId, string> = {
  [AwardId.firstStep]: 'Welcome to GymMane. This one is on the house.',
  [AwardId.firstWorkout]: 'The first one is logged. That is the hard one.',
  [AwardId.firstRoutine]: 'You have a plan to come back to.',
  [AwardId.firstRecord]: 'You beat your best lift on an exercise.',
  [AwardId.streak3]: 'Three days straight. This is how it starts.',
  [AwardId.streak7]: 'A full week without missing a day.',
  [AwardId.workouts10]: 'The first ten are the ones that decide it.',
  [AwardId.tonne1]: 'A thousand kilos lifted across your sets.',
  [AwardId.sets100]: 'A hundred sets finished, one at a time.',
  [AwardId.hours10]: 'Ten hours of training on the clock.',
  [AwardId.workouts50]: 'Fifty sessions behind you.',
  [AwardId.tonnes10]: 'Ten thousand kilos have gone through your hands.',
  [AwardId.hours50]: 'Fifty hours inside the gym.',
  [AwardId.streak30]: 'A month straight. This is a habit now.',
  [AwardId.sets1000]: 'One set at a time, a thousand of them.',
  [AwardId.workouts100]: 'A hundred sessions logged, start to finish.',
  [AwardId.hours100]: 'A hundred hours under the bar, stopwatch in hand.',
  [AwardId.streak100]: 'A hundred days in a row. That is who you are.',
  [AwardId.tonnes100]: 'Everything you have lifted adds up to 100,000 kg.',
  [AwardId.workouts365]: 'A workout for every day of a year, logged one by one.',
};
