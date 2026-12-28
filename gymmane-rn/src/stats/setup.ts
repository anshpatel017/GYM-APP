/**
 * The Progress page's setup checklist, ported from _steps() / _missing in
 * lib/screens/progress_screen.dart. Kept out of the component so the "what is
 * still open" rule can be tested without React.
 */
import type { GymData } from '../persistence/gymData';

export type SetupRoute = 'train' | 'weight' | 'measures' | 'timeline';

export interface SetupStep {
  route: SetupRoute;
  /** ARB key for the row's label. */
  labelKey: string;
  done: boolean;
}

/** Dart _steps(): the four things that make the page come alive, in its order. */
export function setupSteps(data: GymData): SetupStep[] {
  const c = data.collections;
  return [
    { route: 'train', labelKey: 'setupWorkout', done: c.sessions.length > 0 },
    { route: 'weight', labelKey: 'setupWeight', done: c.bodyweight.length > 0 },
    { route: 'measures', labelKey: 'setupMeasures', done: c.measures.length > 0 },
    { route: 'timeline', labelKey: 'setupPhoto', done: c.shots.length > 0 },
  ];
}

/** Dart _missing: the steps still open. */
export function setupMissing(data: GymData): SetupStep[] {
  return setupSteps(data).filter((s) => !s.done);
}
