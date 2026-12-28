/** The 9 built-in program templates, ported from lib/catalog/program_templates.dart. */
import { matchExerciseByName } from '../services/exerciseMatch';

export const kDefaultRoutineSets = 3;

export interface ProgramDay {
  name: string;
  weekday: number | null;
  exercises: Array<[string, number]>; // [display name, set count]
}
export interface ProgramTemplate {
  id: string;
  name: string;
  days: ProgramDay[];
}

const d = (name: string, weekday: number | null, exercises: Array<[string, number]>): ProgramDay => ({
  name,
  weekday,
  exercises,
});

const FULLBODY: Array<[string, number]> = [
  ['Barbell Squat', 3], ['Barbell Bench Press', 3], ['Barbell Row', 3],
  ['Overhead Press', 3], ['Romanian Deadlift', 3], ['Plank', 3],
];
const RR: Array<[string, number]> = [
  ['Negative Pull-up', 3], ['Bodyweight Squat', 3], ['Negative Dip', 3],
  ['Bodyweight Romanian Deadlift', 3], ['Incline Row', 3], ['Incline Push-up', 3],
  ['Plank', 3], ['Banded Pallof Press', 3], ['Reverse Hyperextension', 3],
];

export const kProgramTemplates: readonly ProgramTemplate[] = [
  { id: 'fullbody', name: 'Full Body', days: [d('Full Body', 1, FULLBODY), d('Full Body', 3, FULLBODY), d('Full Body', 5, FULLBODY)] },
  {
    id: 'ppl',
    name: 'Push Pull Legs',
    days: [
      d('Push', 1, [['Barbell Bench Press', 4], ['Incline Dumbbell Press', 3], ['Overhead Press', 3], ['Lateral Raise', 3], ['Triceps Pushdown', 3]]),
      d('Pull', 3, [['Pull Up', 4], ['Barbell Row', 4], ['Lat Pulldown', 3], ['Face Pull', 3], ['Barbell Curl', 3]]),
      d('Legs', 5, [['Barbell Squat', 4], ['Romanian Deadlift', 3], ['Leg Press', 3], ['Leg Curl', 3], ['Standing Calf Raise', 4]]),
    ],
  },
  {
    id: 'upperlower',
    name: 'Upper Lower',
    days: [
      d('Upper', 1, [['Barbell Bench Press', 4], ['Barbell Row', 4], ['Overhead Press', 3], ['Lat Pulldown', 3], ['Barbell Curl', 3], ['Triceps Pushdown', 3]]),
      d('Lower', 2, [['Barbell Squat', 4], ['Romanian Deadlift', 3], ['Leg Press', 3], ['Leg Curl', 3], ['Standing Calf Raise', 4]]),
      d('Upper', 4, [['Incline Dumbbell Press', 4], ['Pull Up', 4], ['Dumbbell Standing Overhead Press', 3], ['Seated Cable Row', 3], ['Hammer Curl', 3], ['Triceps Dip', 3]]),
      d('Lower', 5, [['Deadlift', 3], ['Front Squat', 3], ['Leg Extension', 3], ['Leg Curl', 3], ['Standing Calf Raise', 4]]),
    ],
  },
  {
    id: 'abcd',
    name: 'ABCD Split',
    days: [
      d('A · Chest & Triceps', 1, [['Barbell Bench Press', 4], ['Incline Dumbbell Press', 3], ['Cable Fly', 3], ['Triceps Pushdown', 3], ['Skull Crushers', 3]]),
      d('B · Back & Biceps', 2, [['Pull Up', 4], ['Barbell Row', 4], ['Lat Pulldown', 3], ['Barbell Curl', 3], ['Hammer Curl', 3]]),
      d('C · Legs', 4, [['Barbell Squat', 4], ['Romanian Deadlift', 3], ['Leg Press', 3], ['Leg Curl', 3], ['Standing Calf Raise', 4]]),
      d('D · Shoulders & Abs', 5, [['Overhead Press', 4], ['Lateral Raise', 3], ['Face Pull', 3], ['Hanging Leg Raise', 3], ['Plank', 3]]),
    ],
  },
  {
    id: 'abcde',
    name: 'ABCDE Split',
    days: [
      d('A · Chest', 1, [['Barbell Bench Press', 4], ['Incline Dumbbell Press', 4], ['Cable Fly', 3], ['Triceps Dip', 3]]),
      d('B · Back', 2, [['Deadlift', 3], ['Pull Up', 4], ['Barbell Row', 4], ['Seated Cable Row', 3]]),
      d('C · Legs', 3, [['Barbell Squat', 4], ['Leg Press', 4], ['Leg Extension', 3], ['Leg Curl', 3], ['Standing Calf Raise', 4]]),
      d('D · Shoulders', 4, [['Overhead Press', 4], ['Dumbbell Standing Overhead Press', 3], ['Lateral Raise', 4], ['Face Pull', 3]]),
      d('E · Arms', 5, [['Barbell Curl', 4], ['Skull Crushers', 4], ['Hammer Curl', 3], ['Triceps Pushdown', 3]]),
    ],
  },
  {
    id: 'stronglifts',
    name: 'StrongLifts 5×5',
    days: [
      d('Workout A', 1, [['Barbell Squat', 5], ['Barbell Bench Press', 5], ['Barbell Row', 5]]),
      d('Workout B', 3, [['Barbell Squat', 5], ['Overhead Press', 5], ['Deadlift', 1]]),
    ],
  },
  {
    id: 'startingstrength',
    name: 'Starting Strength',
    days: [
      d('Workout A', 1, [['Barbell Squat', 3], ['Barbell Bench Press', 3], ['Deadlift', 1]]),
      d('Workout B', 3, [['Barbell Squat', 3], ['Overhead Press', 3], ['Barbell Row', 3]]),
    ],
  },
  { id: 'rr', name: 'Recommended Routine', days: [d('Recommended Routine', 1, RR), d('Recommended Routine', 3, RR), d('Recommended Routine', 5, RR)] },
  {
    id: 'home',
    name: 'No Kit',
    days: [
      d('Home A', 2, [['Push Up', 3], ['Pull Up', 3], ['Bodyweight Squat', 3], ['Plank', 3]]),
      d('Home B', 5, [['Triceps Dip', 3], ['Chin Up', 3], ['Lunge', 3], ['Hanging Leg Raise', 3]]),
    ],
  },
];

export interface ResolvedDay {
  name: string;
  weekday: number | null;
  exercises: Array<{ id: string; sets: number }>;
}

/**
 * The pure half of Flutter's applyTemplate: resolve each day's exercise names to
 * catalog ids (deduped within a day). Creating routines / assigning the weekly
 * plan is a store mutation and lives in the state layer.
 */
export function resolveTemplate(template: ProgramTemplate): ResolvedDay[] {
  return template.days.map((day) => {
    const seen = new Set<string>();
    const exercises: Array<{ id: string; sets: number }> = [];
    for (const [name, sets] of day.exercises) {
      const ex = matchExerciseByName(name);
      if (ex == null || seen.has(ex.id)) continue;
      seen.add(ex.id);
      exercises.push({ id: ex.id, sets });
    }
    return { name: day.name, weekday: day.weekday, exercises };
  });
}
