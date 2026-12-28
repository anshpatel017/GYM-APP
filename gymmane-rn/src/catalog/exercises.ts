/**
 * Full exercise catalog (448 built-ins), extracted verbatim from
 * lib/catalog/exercise_catalog.dart into `data/catalog.json` by a read-only
 * Python extractor (tools/extract_catalog.py in the migration notes). Exercise
 * IDs are preserved exactly — they key media, routines, notes, overrides and
 * backups. The classification sets/maps (modes, stretch, warm-up, needs-kit,
 * cardio extras, filter lists) and the 10 calculator metas are extracted too.
 */
import { Exercise } from '../models/exercise';
import catalog from './data/catalog.json';

interface RawExercise {
  id: string;
  name: string;
  primary: string;
  secondary: string[];
  equipment: string;
  difficulty: string;
  art: string;
  steps: string[];
  mode: string;
  aliases: string[];
  kind: string;
}

interface Catalog {
  exercises: RawExercise[];
  modes: Record<string, string>;
  stretchIds: string[];
  warmupIds: string[];
  needsKit: string[];
  cardioExtras: string[];
  calisthenicsEquipment: string[];
  filterMuscles: string[];
  difficulties: string[];
  equipment: string[];
  filterEquipment: string[];
  tools: Array<{ id: string; name: string; desc: string }>;
}

const data = catalog as Catalog;

export const kExercises: readonly Exercise[] = data.exercises.map(
  (e) =>
    new Exercise(
      e.id,
      e.name,
      e.primary,
      e.secondary,
      e.equipment,
      e.difficulty,
      e.art,
      e.steps,
      e.mode,
      e.aliases,
      e.kind,
    ),
);

export const kExerciseById: ReadonlyMap<string, Exercise> = new Map(
  kExercises.map((e) => [e.id, e]),
);

/** classification data (ported verbatim) */
export const kExerciseModes: Readonly<Record<string, string>> = data.modes;
export const kStretchIds: ReadonlySet<string> = new Set(data.stretchIds);
export const kWarmupIds: readonly string[] = data.warmupIds;
export const kNeedsKit: ReadonlySet<string> = new Set(data.needsKit);
export const kCardioExtras: ReadonlySet<string> = new Set(data.cardioExtras);
export const kCalisthenicsEquipment: ReadonlySet<string> = new Set(data.calisthenicsEquipment);
export const kFilterMuscles: readonly string[] = data.filterMuscles;
export const kDifficulties: readonly string[] = data.difficulties;
export const kEquipment: readonly string[] = data.equipment;
export const kFilterEquipment: readonly string[] = data.filterEquipment;

export interface ToolMeta {
  id: string;
  name: string;
  desc: string;
}
export const kToolMeta: readonly ToolMeta[] = data.tools;

/**
 * Dart `t.toolName(id)` / `t.toolDesc(id)` / `t.toolTitle(id)`: the catalogue
 * carries English, the ARB carries all 18 languages. The key is the id with
 * its first letter capitalised, which is how the ARB names them.
 *
 * `fallback` keeps a tool the ARB has never heard of readable rather than
 * printing its key.
 */
export function toolLabelKey(prefix: 'toolName' | 'toolDesc' | 'toolTitle', id: string): string {
  return `${prefix}${id.charAt(0).toUpperCase()}${id.slice(1)}`;
}

/** The three lifts the DOTS/Wilks calculators seed from (squat, bench, deadlift). */
export const kDotsLifts = ['qXTaZnJ', 'EIeI8Vf', 'ila4NZS'] as const;

/** Dart: isNoKit(ex) — bodyweight and not in the needs-kit set. */
export function isNoKit(ex: Exercise): boolean {
  return ex.equipment === 'Bodyweight' && !kNeedsKit.has(ex.id);
}

/** The built-in log mode for an id (cardio/time), before any user override. */
export function catalogMode(id: string): string {
  return kExerciseModes[id] ?? kExerciseById.get(id)?.mode ?? '';
}
