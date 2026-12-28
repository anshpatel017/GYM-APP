/**
 * Exercise library filtering, ported from lib/state/library_state.dart
 * (exercisesMatching / _groupedByMuscle / kindOf / allExercises). Pure over
 * GymData so it can be unit-tested and reused by the UI.
 */
import type { Exercise } from '../models/exercise';
import type { GymPlace } from '../models/place';
import type { GymData } from '../persistence/gymData';
import { exerciseSearch } from '../services/exerciseMatch';
import { hasCatalogLocale, localizedExerciseName } from './catalogI18n';
import { kMuscles } from './muscles';
import {
  catalogMode,
  kCalisthenicsEquipment,
  kCardioExtras,
  kEquipment,
  kExercises,
  kStretchIds,
  kWarmupIds,
  isNoKit,
} from './exercises';

export interface LibraryFilters {
  query?: string;
  muscle?: string | null;
  equipment?: string | null;
  difficulty?: string | null;
  kind?: string | null;
  favouritesOnly?: boolean;
  archivedOnly?: boolean;
  /** Dart exNoGearOnly: bodyweight work that needs no equipment at all. */
  noGearOnly?: boolean;
  /** Dart exMineOnly: only the exercises you added yourself. */
  mineOnly?: boolean;
  /** Dart fitsHere: limit to the gear at the active place. */
  placeOnly?: boolean;
  /** Active locale: when es/it/zh, the search also matches the translated name. */
  locale?: string;
}

/** Lowercase + strip diacritics; leaves CJK and other scripts intact. */
function normLoose(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const muscleOrder = new Map(kMuscles.map((m, i) => [m.id, i]));

/**
 * Dart _cleanSecondary: valid muscle ids, excluding the primary. Dart walks
 * kMuscles rather than the list it was handed, so the result is always in
 * catalog order and is de-duplicated by construction - which is what the
 * saved exSecondary map holds, whatever order they were tapped in.
 */
export function cleanSecondary(primary: string, list: readonly string[]): string[] {
  return kMuscles.map((m) => m.id).filter((id) => id !== primary && list.includes(id));
}

/** Dart kPlacePresets / kPlacePresetGear (lib/state/places_state.dart). */
export const kPlacePresets: readonly string[] = ['gym', 'home', 'outdoors'];
export const kPlacePresetGear: Record<string, readonly string[]> = {
  gym: kEquipment,
  home: ['Bodyweight', 'Dumbbell', 'Kettlebell', 'Band', 'Weighted'],
  outdoors: ['Bodyweight', 'Band'],
};

/**
 * Dart platePairs: how many pairs of one plate size a place has. A size
 * within 0.05 kg of a stored key counts as that key, so 2.5 typed twice
 * does not become two near-identical rows.
 */
export function platePairs(place: GymPlace, kg: number): number {
  for (const [k, v] of place.plates) if (Math.abs(k - kg) < 0.05) return v;
  return 0;
}

/** Dart placeExerciseCount: how much of the library this place can do. */
export function placeExerciseCount(data: GymData, gear: Iterable<string>): number {
  const have = new Set([...gear, 'Bodyweight']);
  return allExercises(data).filter((e) => have.has(e.equipment)).length;
}

/**
 * Dart alternativesHere: when an exercise needs kit the active place has not
 * got, what you could do instead. Same primary muscle and doable here;
 * favourites first, then bodyweight, then the rest.
 */
export function alternativesHere(data: GymData, exId: string, n: number): Exercise[] {
  const all = allExercises(data);
  const ex = all.find((e) => e.id === exId);
  if (ex == null || fitsHere(data, ex)) return [];
  const rank = (e: Exercise): number =>
    data.settings.favorites[e.id] === true ? 0 : e.equipment === 'Bodyweight' ? 1 : 2;
  return all
    .filter((e) => e.id !== ex.id && e.primary === ex.primary && fitsHere(data, e))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, n);
}

/** Dart isArchived: whether this exercise was put away out of the lists. */
export function isArchived(data: GymData, id: string): boolean {
  return data.settings.archived.includes(id);
}

/** Dart similarExercises(ex, n): others that work the same primary muscle. */
export function similarExercises(data: GymData, id: string, n: number): Exercise[] {
  const ex = allExercises(data).find((e) => e.id === id);
  if (ex == null) return [];
  return allExercises(data)
    .filter((e) => e.id !== id && e.primary === ex.primary)
    .slice(0, n);
}

/** Dart kindOf: strength / calisthenics / cardio / stretch. */
export function kindOf(ex: Exercise): string {
  if (ex.kind.length > 0) return ex.kind;
  if (kStretchIds.has(ex.id)) return 'stretch';
  if (catalogMode(ex.id) === 'cardio' || kCardioExtras.has(ex.id)) return 'cardio';
  return kCalisthenicsEquipment.has(ex.equipment) ? 'calisthenics' : 'strength';
}

/**
 * Dart modeOf: how an exercise is logged — '' for weights, else cardio/time.
 * Your own override wins, then a custom exercise's own mode, then the catalog.
 */
export function modeOf(data: GymData, id: string): string {
  const forced = data.settings.modeOverride[id];
  if (forced != null) return forced === 'weight' ? '' : forced;
  const mine = data.collections.custom.find((e) => e.id === id);
  if (mine != null) return mine.mode;
  return catalogMode(id);
}

/** Dart runsClock: this exercise is logged against a clock (a hold or cardio). */
export function runsClock(data: GymData, id: string): boolean {
  return modeOf(data, id).length > 0;
}

/** Dart suggests: this exercise may appear in the picks made for you. */
export function suggests(data: GymData, id: string): boolean {
  return !data.settings.noSuggest.includes(id);
}

/** Dart warmsUp: the workout opens with ramp-up sets for this exercise. */
export function warmsUp(data: GymData, id: string): boolean {
  return data.settings.autoWarmup.includes(id);
}

/** Dart _loadedHolds: the gear that makes a hold a *weighted* hold. */
const kLoadedHolds = new Set(['Dumbbell', 'Kettlebell', 'Cable', 'Machine', 'Weighted']);

/**
 * Dart isRepsOnly: log without a weight column. Your explicit choice wins;
 * failing that it is inferred — bodyweight work (or an unloaded hold) that you
 * have never actually logged a weight against.
 */
export function isRepsOnly(data: GymData, id: string): boolean {
  if (data.settings.repsOnly.includes(id)) return true;
  if (data.settings.repsOnlyOff.includes(id)) return false;
  const equipment = allExercises(data).find((e) => e.id === id)?.equipment;
  const bare =
    modeOf(data, id) === 'time'
      ? !kLoadedHolds.has(equipment ?? '')
      : equipment === 'Bodyweight';
  if (!bare) return false;
  return !hasLoadedHistory(data, id);
}

/** Dart _hasLoadedHistory: any logged set of this exercise carried weight. */
function hasLoadedHistory(data: GymData, id: string): boolean {
  for (const s of data.collections.sessions) {
    for (const e of s.exercises) {
      if (e.id === id && e.sets.some((st) => st.weight > 0)) return true;
    }
  }
  return false;
}

/** Dart mergeTargets: everything logged the same way as `fromId`, bar itself. */
export function mergeTargets(data: GymData, fromId: string): Exercise[] {
  const mode = modeOf(data, fromId);
  return allExercises(data).filter((e) => e.id !== fromId && modeOf(data, e.id) === mode);
}

/** Built-ins (with any secondary overrides applied) + the user's custom exercises. */
export function allExercises(data: GymData): Exercise[] {
  const overrides = data.settings.secondaryOverride;
  const builtins = kExercises.map((e) => {
    const ov = overrides[e.id];
    return ov ? e.copyWith({ secondary: cleanSecondary(e.primary, ov) }) : e;
  });
  return [...builtins, ...data.collections.custom];
}

function groupedByMuscle(list: Exercise[]): Exercise[] {
  return list
    .map((ex, seat) => ({ ex, muscle: muscleOrder.get(ex.primary) ?? kMuscles.length, seat }))
    .sort((a, b) => (a.muscle === b.muscle ? a.seat - b.seat : a.muscle - b.muscle))
    .map((s) => s.ex);
}

/**
 * Dart fitsHere: with no active place everything fits; otherwise it is the
 * gear that place has, plus your own exercises, which are assumed doable
 * anywhere.
 */
export function fitsHere(data: GymData, ex: Exercise): boolean {
  const id = data.settings.activePlaceId;
  if (id === '') return true;
  const place = data.collections.places.find((pl) => pl.id === id) ?? null;
  if (place == null) return true;
  if (data.collections.custom.some((e) => e.id === ex.id)) return true;
  return new Set([...place.equipment, 'Bodyweight']).has(ex.equipment);
}

/** Dart exercisesMatching: apply search + filters, then group by muscle. */
export function filteredExercises(data: GymData, f: LibraryFilters): Exercise[] {
  const archived = new Set(data.settings.archived);
  const custom = new Set(data.collections.custom.map((e) => e.id));
  // Dart fitsHere: no active place means everything fits; otherwise the
  // place's gear, plus your own exercises which are assumed doable anywhere.
  const place = data.settings.activePlaceId === ''
    ? null
    : data.collections.places.find((pl) => pl.id === data.settings.activePlaceId) ?? null;
  const gear = place == null ? null : new Set([...place.equipment, 'Bodyweight']);
  const fitsPlace = (ex: Exercise): boolean =>
    gear == null || gear.has(ex.equipment) || custom.has(ex.id);
  const favorites = data.settings.favorites;
  const archivedOnly = f.archivedOnly ?? false;
  const matchesSearch = exerciseSearch(f.query ?? '');
  // Additive localized matching: when a translated catalog locale is active, a
  // query also matches the translated name. This only ADDS matches — the English
  // matcher is unchanged, so English (and untranslated locales) behave as before.
  const nq = normLoose((f.query ?? '').trim());
  const locale = f.locale;
  const useLocalized = nq.length > 0 && locale != null && hasCatalogLocale(locale);
  const matchesLocalized = (ex: Exercise): boolean =>
    useLocalized && normLoose(localizedExerciseName(ex.id, locale, ex.name)).includes(nq);

  const list = allExercises(data).filter((ex) => {
    if (archived.has(ex.id) !== archivedOnly) return false;
    if (f.favouritesOnly && favorites[ex.id] !== true) return false;
    if (!matchesSearch(ex) && !matchesLocalized(ex)) return false;
    if (f.muscle != null && ex.primary !== f.muscle && !ex.secondary.includes(f.muscle)) return false;
    if (f.difficulty != null && ex.difficulty !== f.difficulty) return false;
    if (f.equipment != null && ex.equipment !== f.equipment) return false;
    if (f.kind != null && kindOf(ex) !== f.kind) return false;
    // Dart places_state.dart layers these three on top of the base predicate.
    if (f.noGearOnly === true && !isNoKit(ex)) return false;
    if (f.mineOnly === true && !custom.has(ex.id)) return false;
    if (f.placeOnly === true && !fitsPlace(ex)) return false;
    return true;
  });

  const muscle = f.muscle;
  if (muscle == null) return groupedByMuscle(list);
  const primary = list.filter((ex) => ex.primary === muscle);
  const secondary = groupedByMuscle(list.filter((ex) => ex.primary !== muscle));
  return [...primary, ...secondary];
}

/** Dart getFilteredExercises: exercises hitting any selected muscle (primary or secondary). */
export function exercisesForMuscles(data: GymData, selected: string[]): Exercise[] {
  if (selected.length === 0) return [];
  const set = new Set(selected);
  const archived = new Set(data.settings.archived);
  return groupedByMuscle(
    allExercises(data).filter(
      (ex) => (set.has(ex.primary) || ex.secondary.some((s) => set.has(s))) && !archived.has(ex.id),
    ),
  );
}

/**
 * Dart _defaultPicks: a sensible default session. One exercise per selected
 * muscle first, then the pool is topped up to six. Within each step your
 * favourites come first, then anything you have done before. Exercises you
 * have switched off under "suggest in quick workouts" never appear.
 */
const kPickTarget = 6;

export function defaultPicksForMuscles(data: GymData, selected: string[]): string[] {
  const pool = exercisesForMuscles(data, selected).filter((e) => suggests(data, e.id));
  if (pool.length <= kPickTarget) return pool.map((e) => e.id);

  const logged = new Set(
    data.collections.sessions.flatMap((s) => s.exercises.map((e) => e.id)),
  );
  const rank = (e: Exercise): number =>
    data.settings.favorites[e.id] === true ? 0 : logged.has(e.id) ? 1 : 2;
  // Dart sorts with a stable compare, so equal ranks keep catalog order.
  const byRank = (a: Exercise, b: Exercise): number => rank(a) - rank(b);

  const picks: Exercise[] = [];
  for (const m of selected) {
    const forMuscle = pool.filter((e) => e.primary === m && !picks.includes(e)).sort(byRank);
    const first = forMuscle[0];
    if (first != null) picks.push(first);
  }
  for (const e of pool.filter((x) => !picks.includes(x)).sort(byRank)) {
    if (picks.length >= kPickTarget) break;
    picks.push(e);
  }
  return picks.map((e) => e.id);
}

/**
 * Dart _kindPool: the pool a warm-up or cardio session is built from. Warm-up
 * is the catalog's own ordered list; cardio is every cardio exercise plus the
 * conditioning moves Dart counts as cardio. Both are filtered to what fits
 * the active place and is not archived.
 */
export function kindPool(data: GymData, kind: string): Exercise[] {
  const all = allExercises(data);
  const pool =
    kind === 'cardio'
      ? all.filter((e) => kindOf(e) === 'cardio' || kCardioExtras.has(e.id))
      : kWarmupIds.map((id) => all.find((e) => e.id === id)).filter((e): e is Exercise => e != null);
  return pool.filter((e) => fitsHere(data, e) && !isArchived(data, e.id));
}

/**
 * Dart startKindWorkout's opening picks: for cardio, the one you have done
 * before; for a warm-up, the first six the catalog suggests.
 */
export function kindPicks(data: GymData, kind: string): string[] {
  const logged = new Set(data.collections.sessions.flatMap((x) => x.exercises.map((e) => e.id)));
  const pool = kindPool(data, kind).filter((e) => suggests(data, e.id));
  const picks = kind === 'cardio' ? pool.filter((e) => logged.has(e.id)).slice(0, 1) : pool.slice(0, 6);
  return picks.map((e) => e.id);
}

/**
 * Dart reviewExercises: what step 2 lists - the focus or kind pool, plus
 * anything picked that is not in it, with the seeded picks first.
 */
export function reviewExercises(
  data: GymData,
  kind: string | null,
  selected: string[],
  picks: readonly string[],
  seed: readonly string[],
): Exercise[] {
  const base = kind == null ? exercisesForMuscles(data, selected) : kindPool(data, kind);
  const baseIds = new Set(base.map((e) => e.id));
  const extras = allExercises(data).filter((e) => picks.includes(e.id) && !baseIds.has(e.id));
  const all = [...base, ...extras];
  return [...all.filter((e) => seed.includes(e.id)), ...all.filter((e) => !seed.includes(e.id))];
}

/**
 * Dart trainSearchResults: when the picker has a query, search the whole
 * (non-archived) catalog rather than just the chosen muscles, capped at 40.
 * Localized names match additively, exactly as in filteredExercises.
 */
export function trainSearchResults(data: GymData, query: string, locale?: string): Exercise[] {
  if (query.trim().length === 0) return [];
  const archived = new Set(data.settings.archived);
  const matchesSearch = exerciseSearch(query);
  const nq = normLoose(query.trim());
  const useLocalized = locale != null && hasCatalogLocale(locale);
  const out: Exercise[] = [];
  for (const ex of allExercises(data)) {
    if (archived.has(ex.id)) continue;
    const hit =
      matchesSearch(ex) ||
      (useLocalized && normLoose(localizedExerciseName(ex.id, locale, ex.name)).includes(nq));
    if (!hit) continue;
    out.push(ex);
    if (out.length >= 40) break;
  }
  return out;
}

/** Dart _cleanAliases: trimmed, non-empty, case-insensitively unique, never the name itself. */
export function cleanAliases(name: string, raw: readonly string[]): string[] {
  const seen = new Set([name.trim().toLowerCase()]);
  const out: string[] = [];
  for (const a of raw.map((x) => x.trim())) {
    const key = a.toLowerCase();
    if (a === '' || seen.has(key)) continue;
    seen.add(key);
    out.push(a);
  }
  return out;
}

/** Dart _cleanSteps: trimmed, bullet/number prefixes stripped, blanks dropped. */
const BULLET = /^(\d+[.)]|[-•*])\s*/;
export function cleanSteps(raw: readonly string[]): string[] {
  const out: string[] = [];
  for (const s of raw) {
    const t = s.trim().replace(BULLET, '').trim();
    if (t !== '') out.push(t);
  }
  return out;
}

/** What addCustomExercise / updateCustomExercise take. */
export interface CustomExerciseInput {
  name: string;
  primary: string;
  equipment: string;
  difficulty: string;
  secondary?: string[];
  steps?: string[];
  mode?: string;
  aliases?: string[];
  kind?: string;
}
