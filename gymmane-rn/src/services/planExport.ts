import { type GymData } from '../persistence/gymData';
import { type Routine, SetKind } from '../models/workout';
import { chainsToNext, routineSets, routineTitle, planIdsOn } from '../state/routineLogic';
import { allExercises } from '../catalog/library';
import { round3 } from '../utils/num';

/** Dart _kindNames, indexed by SetKind. */
const KIND_NAMES = ['normal', 'warmup', 'drop', 'failure', 'restpause'];

/**
 * Dart exportPlanJson: the shareable plan document. Same shape the importer
 * reads back, so a routine shared from here lands correctly in either build.
 */
export function exportPlanJson(
  data: GymData,
  list: readonly Routine[],
  withSchedule = true,
  newRoutineName = 'New routine',
): string {
  const byId = new Map(allExercises(data).map((e) => [e.id, e]));
  const custom = new Set(data.collections.custom.map((e) => e.id));

  const plan: Record<string, unknown> = {
    gymmane: 'plan',
    v: 1,
    unit: 'kg',
    routines: list.map((r) => {
      const out: Record<string, unknown> = { name: routineTitle(r, newRoutineName) };
      if (r.group !== '') out['group'] = r.group;
      if (withSchedule) {
        const days: number[] = [];
        for (let d = 1; d <= 7; d++) if (planIdsOn(data, d).includes(r.id)) days.push(d);
        out['days'] = days;
      }
      out['exercises'] = r.exerciseIds.flatMap((id) => {
        const ex = byId.get(id);
        if (ex == null) return [];
        const item: Record<string, unknown> = {
          id,
          name: ex.name,
          sets: routineSets(r, id),
        };
        const planned = r.plan[id] ?? [];
        if (planned.length > 0) {
          item['plan'] = planned.map((p) => {
            const sp: Record<string, unknown> = {};
            if (p.kind !== SetKind.normal) sp['type'] = KIND_NAMES[p.kind] ?? 'normal';
            if (p.reps != null) sp['reps'] = p.reps;
            if (p.weightKg != null) sp['weight'] = round3(p.weightKg);
            if (p.sec != null) sp['time'] = p.sec;
            if (p.km != null) sp['distance'] = p.km;
            return sp;
          });
        }
        if (chainsToNext(r, id)) item['superset'] = true;
        const rest = r.rest[id] ?? data.settings.exerciseRest[id];
        if (rest != null) item['rest'] = rest;
        if (custom.has(id)) {
          const c: Record<string, unknown> = {
            muscle: ex.primary,
            equipment: ex.equipment,
            level: ex.difficulty,
          };
          if (ex.secondary.length > 0) c['secondary'] = ex.secondary;
          if (ex.steps.length > 0) c['steps'] = ex.steps;
          if (ex.mode !== '') c['track'] = ex.mode;
          item['custom'] = c;
        }
        return [item];
      });
      return out;
    }),
  };

  // Dart encodePlan uses a two-space indent.
  return JSON.stringify(plan, null, 2);
}

/** A filename-safe slug, as Dart's sharePlan builds. */
export function planFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `gymmane-${slug === '' ? 'plan' : slug}.json`;
}

/**
 * Dart `sharePlan`'s filename: the title when the caller gives one (the week
 * share does), else the first routine's own name.
 */
export function planShareName(
  routines: readonly Routine[],
  fallbackName: string,
  title?: string,
): string {
  const first = routines[0];
  const name = title ?? (first == null ? '' : first.name === '' ? fallbackName : first.name);
  return planFileName(name);
}
