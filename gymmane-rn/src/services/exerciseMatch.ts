/**
 * Fuzzy exercise name matching, ported from lib/services/exercise_match.dart.
 * `localName` defaults to the exercise's own name (the Flutter app substitutes a
 * localized label; the i18n layer can inject one later).
 */
import { kExerciseAliases } from '../catalog/aliases';
import { kExercises } from './../catalog/exercises';
import type { Exercise } from '../models/exercise';

const STOP = new Set(['the', 'a', 'an', 'with', 'on', 'to', 'and', 'or', 'in', 'for', 'v', 'var']);

const SYN: Record<string, string> = {
  lat: 'lateral', lats: 'lateral',
  bicep: 'biceps', bicepts: 'biceps',
  tricep: 'triceps', tricepts: 'triceps',
  db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', bw: 'bodyweight',
  dumbell: 'dumbbell', dumbells: 'dumbbell', dumbbells: 'dumbbell',
  barbells: 'barbell', cables: 'cable', machines: 'machine', bands: 'band',
  ohp: 'overhead press',
  pushup: 'push up', pushups: 'push up', pullup: 'pull up', pullups: 'pull up',
  chinup: 'chin up', chinups: 'chin up', situp: 'sit up', situps: 'sit up',
  curls: 'curl', rows: 'row', presses: 'press',
  ups: 'up', downs: 'down', climbers: 'climber', crushers: 'crusher',
  squats: 'squat', raises: 'raise', extensions: 'extension',
  flyes: 'fly', flies: 'fly', flys: 'fly',
  deadlifts: 'deadlift', lunges: 'lunge', dips: 'dip', pulldowns: 'pulldown',
  legs: 'leg', arms: 'arm', abs: 'abdominal', delts: 'deltoid',
  lever: 'machine', smith: 'machine', skullcrusher: 'lying triceps extension',
  skullcrushers: 'lying triceps extension',
  rdl: 'romanian deadlift', sldl: 'stiff leg deadlift',
};

const EQUIPMENT = new Set([
  'barbell', 'dumbbell', 'cable', 'machine', 'smith', 'kettlebell', 'band',
  'bodyweight', 'lever', 'sled', 'weighted', 'assisted', 'ez',
]);

const MODIFIERS = new Set([
  'one', 'single', 'arm', 'seated', 'sitted', 'standing', 'lying', 'alternate', 'alternating',
  'wide', 'close', 'narrow', 'grip', 'straight', 'bent', 'over', 'both', 'two', 'double', 'hand',
]);

const LEGS = new Set(['quads', 'glutes', 'hamstrings', 'calves']);

function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/[àáâãä]/g, 'a')
    .replace(/[èéêë]/g, 'e')
    .replace(/[ìíîï]/g, 'i')
    .replace(/[òóôõö]/g, 'o')
    .replace(/[ùúûü]/g, 'u')
    .replace(/ñ/g, 'n');
}

export function nameTokens(raw: string): string[] {
  const out: string[] = [];
  for (const part of fold(raw).split(/[^a-z0-9]+/)) {
    if (part.length === 0 || STOP.has(part)) continue;
    const mapped = SYN[part] ?? part;
    out.push(...mapped.split(' '));
  }
  return out;
}

export function searchKey(raw: string): string {
  return nameTokens(raw).join(' ');
}
export function sortedKey(raw: string): string {
  return [...nameTokens(raw)].sort().join(' ');
}

const keyCache = new Map<string, string>();
function keyOf(name: string): string {
  let k = keyCache.get(name);
  if (k == null) {
    k = searchKey(name);
    keyCache.set(name, k);
  }
  return k;
}

const aliasIndex: Record<string, string> = {};
for (const [exName, list] of Object.entries(kExerciseAliases)) {
  for (const alias of list) aliasIndex[sortedKey(alias)] = exName;
}

function inter(a: Set<string>, b: Set<string> | ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  for (const x of a) if (b.has(x)) out.add(x);
  return out;
}
function diff(a: Set<string>, b: Set<string> | ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  for (const x of a) if (!b.has(x)) out.add(x);
  return out;
}
function containsAll(a: Set<string>, b: Set<string>): boolean {
  for (const x of b) if (!a.has(x)) return false;
  return true;
}

function sameEquipment(q: Set<string>, c: Set<string>): boolean {
  const qe = inter(q, EQUIPMENT);
  const ce = inter(c, EQUIPMENT);
  if (qe.size === 0 || ce.size === 0) return true;
  return inter(qe, ce).size > 0;
}

function fits(qCore: Set<string>, q: Set<string>, c: Set<string>): boolean {
  if (qCore.size > 0 && containsAll(c, qCore)) return true;
  const cMeaning = diff(c, EQUIPMENT);
  return cMeaning.size >= 2 && diff(cMeaning, MODIFIERS).size > 0 && containsAll(q, cMeaning);
}

function sameMuscle(hint: string | null, e: Exercise): boolean {
  return (
    hint == null ||
    e.primary === hint ||
    e.secondary.includes(hint) ||
    (LEGS.has(hint) && LEGS.has(e.primary)) ||
    (hint === 'lowerback' && (e.primary === 'hamstrings' || e.primary === 'glutes'))
  );
}

function score(q: Set<string>, c: Set<string>): number {
  const shared = inter(q, c);
  if (diff(shared, EQUIPMENT).size === 0) return 0;
  return shared.size * 3 - diff(c, q).size - diff(q, c).size;
}

const MUSCLE_HINTS: ReadonlyArray<[string[], string]> = [
  [['hyperextension', 'back extension', 'superman', 'lower back', 'erector', 'deadlift'], 'lowerback'],
  [['calf', 'calves', 'soleus'], 'calves'],
  [['hamstring', 'leg curl', 'good morning', 'nordic'], 'hamstrings'],
  [['glute', 'hip thrust', 'bridge', 'kickback'], 'glutes'],
  [['quad', 'squat', 'leg press', 'leg extension', 'lunge', 'step up', 'hack'], 'quads'],
  [['oblique', 'twist', 'side bend', 'wood chop', 'russian'], 'obliques'],
  [['crunch', 'sit up', 'plank', 'abdominal', 'leg raise', 'hollow', 'v up'], 'abdomen'],
  [['shrug', 'trap ', 'trapezius', 'upright row'], 'trapezius'],
  [['forearm', 'wrist', 'farmer', 'gripper', 'hand grip'], 'forearm'],
  [['triceps', 'pushdown', 'skullcrusher', 'kickback', 'dip'], 'triceps'],
  [['biceps', 'curl', 'preacher', 'chin up'], 'biceps'],
  [['lateral raise', 'shoulder', 'overhead press', 'military', 'arnold', 'face pull', 'delt', 'upright'], 'shoulders'],
  [['row', 'pulldown', 'pull up', 'pullover', 'lateral pull'], 'back'],
  [['bench press', 'chest', 'fly', 'pec', 'push up', 'press'], 'chest'],
];

export function guessMuscle(name: string): string | null {
  const flat = ` ${nameTokens(name).join(' ')} `;
  for (const [needles, muscle] of MUSCLE_HINTS) {
    for (const needle of needles) {
      if (flat.includes(` ${needle}`) || flat.includes(`${needle} `)) return muscle;
    }
  }
  return null;
}

export function matchExercise(
  name: string,
  pool: readonly Exercise[],
  localName: (e: Exercise) => string = (e) => e.name,
): Exercise | null {
  const key = searchKey(name);
  if (key.length === 0) return null;

  for (const e of pool) if (keyOf(e.name) === key) return e;
  for (const e of pool) if (e.aliases.some((a) => keyOf(a) === key)) return e;

  const alias = aliasIndex[sortedKey(name)];
  if (alias != null) {
    const wanted = searchKey(alias);
    for (const e of pool) if (searchKey(e.name) === wanted) return e;
  }

  for (const e of pool) {
    const label = localName(e);
    if (label !== e.name && keyOf(label) === key) return e;
  }

  const q = new Set(key.split(' '));
  const qMeaning = diff(q, EQUIPMENT);
  if (qMeaning.size === 0) return null;
  const qCore = diff(qMeaning, MODIFIERS);
  const hint = guessMuscle(name);

  let exact: Exercise | null = null;
  let exactExtra = 1 << 30;
  let loose: Exercise | null = null;
  let looseScore = 0;

  for (const e of pool) {
    const c = new Set(nameTokens(e.name));
    if (c.size === 0 || !sameEquipment(q, c) || !sameMuscle(hint, e)) continue;
    if (containsAll(c, qMeaning)) {
      const extra = diff(c, q).size;
      if (extra < exactExtra) {
        exact = e;
        exactExtra = extra;
      }
    } else if (fits(qCore, q, c)) {
      const s = score(q, c);
      if (s > looseScore) {
        loose = e;
        looseScore = s;
      }
    }
  }
  return exact ?? (looseScore >= 3 ? loose : null);
}

/** Match a name against the full built-in catalog. */
export function matchExerciseByName(name: string): Exercise | null {
  return matchExercise(name, kExercises);
}

export type ExerciseFilter = (e: Exercise) => boolean;

/** Live-search predicate, ported from exerciseSearch() in exercise_match.dart. */
export function exerciseSearch(
  query: string,
  localName: (e: Exercise) => string = (e) => e.name,
): ExerciseFilter {
  const plain = query.trim().toLowerCase();
  if (plain.length === 0) return () => true;
  const key = searchKey(query);
  return (e) => {
    const label = localName(e);
    if (e.name.toLowerCase().includes(plain) || label.toLowerCase().includes(plain)) return true;
    if (e.aliases.some((a) => a.toLowerCase().includes(plain))) return true;
    if (key.length === 0) return false;
    if (keyOf(e.name).includes(key) || keyOf(label).includes(key)) return true;
    if (e.aliases.some((a) => keyOf(a).includes(key))) return true;
    return kExerciseAliases[e.name]?.some((a) => keyOf(a).includes(key)) ?? false;
  };
}
