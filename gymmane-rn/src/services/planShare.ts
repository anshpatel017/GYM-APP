/**
 * Shared-plan (routine) import/export, ported from lib/services/plan_share.dart.
 * parsePlan reads JSON (incl. fenced / embedded) or CSV; encodePlan is the
 * pretty-printed JSON writer. Pure — the mapping of a PlanRoutine onto the
 * mutable routine store lives in the state layer (the pure resolver and
 * planned-set derivation below are provided for it).
 */
import { kExerciseById } from '../catalog/exercises';
import { kDefaultRoutineSets } from '../catalog/programTemplates';
import type { Exercise } from '../models/exercise';
import { PlannedSet, SetKind, setKindFrom } from '../models/workout';
import { dartRound } from '../utils/num';
import { matchExerciseByName } from './exerciseMatch';

export interface PlanSet {
  reps: number | null;
  weightKg: number | null;
  kind: number;
  sec: number | null;
  km: number | null;
}
export interface PlanItem {
  name: string;
  sets: number | null;
  id: string | null;
  reps: number | null;
  weightKg: number | null;
  restSec: number | null;
  superset: boolean;
  plan: PlanSet[];
  muscle: string | null;
  secondary: string[];
  equipment: string | null;
  level: string | null;
  steps: string[];
  mode: string;
}
export interface PlanRoutine {
  name: string;
  items: PlanItem[];
  group: string;
  days: number[];
}

type JObj = Record<string, unknown>;

const NAME_KEYS = ['name', 'routine', 'title', 'nombre', 'rutina', 'workout', 'day', 'dia'];
const LIST_KEYS = ['exercises', 'items', 'ejercicios', 'movements', 'exercicios', 'esercizi', 'ubungen'];
const ROUTINE_LIST_KEYS = ['routines', 'rutinas', 'plan', 'days', 'workouts', 'sessions', 'dias'];
const GROUP_KEYS = ['group', 'grupo', 'folder', 'program', 'programme', 'programa', 'split'];
const WEEK_KEYS = ['weeks', 'semanas', 'mesocycle', 'blocks'];
const DAY_KEYS = ['days', 'dias', 'weekdays', 'schedule', 'on'];
const SET_KEYS = ['sets', 'series', 'setcount'];
const REP_KEYS = ['reps', 'repetitions', 'repeticiones', 'rep', 'repeticoes', 'ripetizioni'];
const WEIGHT_KEYS = ['weight', 'weightkg', 'load', 'kg', 'peso', 'carga', 'lbs', 'lb'];
const REST_KEYS = ['rest', 'restseconds', 'restsec', 'descanso', 'pause', 'riposo'];
const TIME_KEYS = ['time', 'duration', 'seconds', 'sec', 'secs', 'tiempo', 'durationseconds'];
const DISTANCE_KEYS = ['distance', 'km', 'distancekm', 'distancia'];
const ITEM_NAME_KEYS = ['name', 'exercise', 'ejercicio', 'movement', 'exercisename', 'title', 'nombre'];

const WEEKDAY_NAMES: Record<number, string[]> = {
  1: ['monday', 'mon', 'lunes', 'lun', 'segunda', 'lunedi', 'montag', 'mo'],
  2: ['tuesday', 'tue', 'tues', 'martes', 'mar', 'terca', 'martedi', 'dienstag', 'di'],
  3: ['wednesday', 'wed', 'miercoles', 'mie', 'quarta', 'mercoledi', 'mittwoch', 'mi'],
  4: ['thursday', 'thu', 'thur', 'thurs', 'jueves', 'jue', 'quinta', 'giovedi', 'donnerstag', 'do'],
  5: ['friday', 'fri', 'viernes', 'vie', 'sexta', 'venerdi', 'freitag', 'fr'],
  6: ['saturday', 'sat', 'sabado', 'sab', 'sabato', 'samstag', 'sa'],
  7: ['sunday', 'sun', 'domingo', 'dom', 'domenica', 'sonntag', 'so'],
};

const norm = (key: unknown): string => String(key).toLowerCase().replace(/[^a-z]/g, '');
const isObj = (v: unknown): v is JObj => v != null && typeof v === 'object' && !Array.isArray(v);

function value(map: JObj, keys: string[]): unknown {
  for (const key of keys) {
    for (const [k, v] of Object.entries(map)) if (norm(k) === key) return v;
  }
  return undefined;
}
function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';
}
function isLb(v: unknown): boolean {
  return typeof v === 'string' && /^\s*(lb|lbs|pounds?)\s*$/i.test(v);
}
function intOf(v: unknown): number | null {
  if (typeof v === 'number') return dartRound(v);
  if (typeof v === 'string') {
    const m = v.match(/\d+/);
    return m == null ? null : Number.parseInt(m[0], 10);
  }
  return null;
}
function doubleOf(v: unknown): number | null {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const m = v.match(/\d+(?:[.,]\d+)?/);
    return m == null ? null : Number.parseFloat(m[0].replace(',', '.'));
  }
  return null;
}
function weightOf(v: unknown, lb: boolean): number | null {
  const n = doubleOf(v);
  if (n == null) return null;
  const inLb = lb || (typeof v === 'string' && /lb/i.test(v));
  return inLb ? n / 2.20462 : n;
}
function secondsOf(v: unknown): number | null {
  if (typeof v === 'number') return dartRound(v);
  if (typeof v !== 'string') return null;
  const s = v.trim().toLowerCase();
  const clock = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (clock) {
    const a = Number(clock[1]);
    const b = Number(clock[2]);
    return clock[3] == null ? a * 60 + b : a * 3600 + b * 60 + Number(clock[3]);
  }
  const n = doubleOf(s);
  if (n == null) return null;
  if (s.includes('h')) return dartRound(n * 3600);
  if (s.includes('min') || /\d\s*m\b/.test(s)) return dartRound(n * 60);
  return dartRound(n);
}
function kindOf(v: unknown): number {
  const s = norm(v);
  if (s.startsWith('warm') || s.startsWith('calent') || s === 'w') return 1;
  if (s.startsWith('drop')) return 2;
  if (s.startsWith('fail') || s.startsWith('fallo') || s === 'amrap') return 3;
  if (s.startsWith('restpause') || s === 'rp') return 4;
  return 0;
}
function daysOf(v: unknown): number[] {
  const list: unknown[] = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,/;\s]+/) : [];
  const out = new Set<number>();
  for (const dd of list) {
    if (typeof dd === 'number' && dd >= 1 && dd <= 7) out.add(Math.trunc(dd));
    if (typeof dd === 'string') {
      const k = dd
        .toLowerCase()
        .replace(/[áàâä]/g, 'a')
        .replace(/[éèêë]/g, 'e')
        .replace(/[íìîï]/g, 'i')
        .replace(/[óòôö]/g, 'o')
        .replace(/[úùûü]/g, 'u')
        .replace(/ç/g, 'c')
        .replace(/[^a-z0-9]/g, '');
      const n = /^\d+$/.test(k) ? Number(k) : null;
      if (n != null && n >= 1 && n <= 7) {
        out.add(n);
        continue;
      }
      for (const [day, names] of Object.entries(WEEKDAY_NAMES)) {
        if (names.includes(k) || (k.length > 3 && (names[0] as string).startsWith(k))) out.add(Number(day));
      }
    }
  }
  return [...out].sort((a, b) => a - b);
}

function planSetsOf(raw: unknown, lb: boolean): PlanSet[] {
  if (!Array.isArray(raw)) return [];
  const out: PlanSet[] = [];
  for (const s of raw) {
    if (!isObj(s)) continue;
    out.push({
      reps: intOf(value(s, REP_KEYS)),
      weightKg: weightOf(value(s, WEIGHT_KEYS), lb || value(s, ['lbs', 'lb']) !== undefined),
      kind: kindOf(value(s, ['type', 'kind', 'tipo', 'settype'])),
      sec: secondsOf(value(s, TIME_KEYS)),
      km: doubleOf(value(s, DISTANCE_KEYS)),
    });
  }
  return out;
}

function itemsOf(raw: unknown, lb: boolean): PlanItem[] {
  if (!Array.isArray(raw)) return [];
  const out: PlanItem[] = [];
  for (const entry of raw) {
    if (typeof entry === 'string') {
      if (entry.trim().length > 0) out.push(blankItem(entry.trim()));
      continue;
    }
    if (!isObj(entry)) continue;
    const name = str(value(entry, ITEM_NAME_KEYS));
    const id = str(value(entry, ['id', 'exerciseid']));
    if (name.length === 0 && id.length === 0) continue;
    const itemLb = lb || isLb(value(entry, ['unit', 'units'])) || value(entry, ['lbs', 'lb']) !== undefined;
    const customRaw = value(entry, ['custom', 'own', 'details']);
    const info: JObj = isObj(customRaw) ? customRaw : {};
    const steps = value(info, ['steps', 'howto', 'pasos', 'instructions']);
    const superset = value(entry, ['superset', 'supersetwithnext', 'linked', 'chain']);
    const secondaryRaw = value(info, ['secondary', 'secondarymuscles']);
    out.push({
      name: name.length === 0 ? id : name,
      sets: intOf(value(entry, SET_KEYS)),
      id: id.length === 0 ? null : id,
      reps: intOf(value(entry, REP_KEYS)),
      weightKg: weightOf(value(entry, WEIGHT_KEYS), itemLb),
      restSec: secondsOf(value(entry, REST_KEYS)),
      superset: superset === true || (typeof superset === 'string' && superset.toLowerCase() === 'true'),
      plan: planSetsOf(value(entry, ['plan', 'setplan', 'setsplan', 'detail']), itemLb),
      muscle: str(value(info, ['muscle', 'primary', 'musculo'])) || null,
      equipment: str(value(info, ['equipment', 'material', 'gear'])) || null,
      level: str(value(info, ['level', 'difficulty', 'nivel'])) || null,
      steps: Array.isArray(steps) ? steps.filter((x): x is string => typeof x === 'string') : [],
      mode: str(value(info, ['track', 'mode', 'type'])),
      secondary: Array.isArray(secondaryRaw)
        ? secondaryRaw.filter((x): x is string => typeof x === 'string')
        : [],
    });
  }
  return out;
}

function blankItem(name: string): PlanItem {
  return {
    name,
    sets: null,
    id: null,
    reps: null,
    weightKg: null,
    restSec: null,
    superset: false,
    plan: [],
    muscle: null,
    secondary: [],
    equipment: null,
    level: null,
    steps: [],
    mode: '',
  };
}

function candidates(raw: string): string[] {
  const text = raw.trim();
  const out = [text];
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) out.push((fenced[1] as string).trim());
  for (const [open, close] of [
    ['{', '}'],
    ['[', ']'],
  ] as const) {
    const start = text.indexOf(open);
    const end = text.lastIndexOf(close);
    if (start >= 0 && end > start) out.push(text.substring(start, end + 1));
  }
  return out;
}
function decode(raw: string): unknown {
  for (const text of candidates(raw)) {
    try {
      const data: unknown = JSON.parse(text);
      if (isObj(data) || Array.isArray(data)) return data;
    } catch {
      continue;
    }
  }
  return null;
}

function listOfRoutines(list: unknown[]): boolean {
  return list.length > 0 && list.every((e) => isObj(e) && Array.isArray(value(e, LIST_KEYS)));
}
function routineList(map: JObj): unknown[] | null {
  for (const [key, v] of Object.entries(map)) {
    const k = norm(key);
    if (!ROUTINE_LIST_KEYS.includes(k) || !Array.isArray(v)) continue;
    if (v.length > 0 && v.every((e) => typeof e === 'number' || typeof e === 'string') && DAY_KEYS.includes(k)) {
      continue;
    }
    return v;
  }
  return null;
}

export function parsePlan(raw: string): PlanRoutine[] {
  const data = decode(raw);
  if (data == null) return parseCsv(raw);
  const lb = isObj(data) && isLb(value(data, ['unit', 'units', 'unidad']));
  const out: PlanRoutine[] = [];

  const addRoutine = (map: JObj, group: string): void => {
    const items = itemsOf(value(map, LIST_KEYS), lb);
    if (items.length === 0) return;
    const own = str(value(map, GROUP_KEYS));
    out.push({
      name: str(value(map, NAME_KEYS)),
      items,
      group: own.length > 0 ? own : group,
      days: daysOf(value(map, DAY_KEYS)),
    });
  };
  const addRoutines = (list: unknown[], group: string): void => {
    if (list.length > 0 && list.every((e) => typeof e === 'string')) {
      out.push({ name: '', items: itemsOf(list, lb), group, days: [] });
      return;
    }
    for (const r of list) if (isObj(r)) addRoutine(r, group);
  };

  if (isObj(data)) {
    const program = str(value(data, GROUP_KEYS));
    const weeks = value(data, WEEK_KEYS);
    const nested = routineList(data);
    if (Array.isArray(weeks)) {
      let n = 0;
      for (const w of weeks) {
        n++;
        if (!isObj(w)) continue;
        const label = str(value(w, [...NAME_KEYS, 'week', 'semana']));
        const week = label.length > 0 ? label : `Week ${n}`;
        const group = program.length === 0 ? week : `${program} · ${week}`;
        const inner = routineList(w);
        if (inner != null) addRoutines(inner, group);
      }
    } else if (nested != null) {
      const name = str(value(data, NAME_KEYS));
      addRoutines(nested, program.length > 0 ? program : listOfRoutines(nested) ? name : '');
    } else {
      addRoutine(data, '');
    }
  } else if (Array.isArray(data)) {
    addRoutines(data, '');
  }
  return out;
}

function csvRows(raw: string): string[][] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];
  const first = lines[0] as string;
  const sep = [';', '\t', ','].reduce((a, b) => (first.split(a).length >= first.split(b).length ? a : b));
  const split = (line: string): string[] => {
    const cells: string[] = [];
    let cell = '';
    let quoted = false;
    for (const c of line) {
      if (c === '"') quoted = !quoted;
      else if (c === sep && !quoted) {
        cells.push(cell.trim());
        cell = '';
      } else cell += c;
    }
    cells.push(cell.trim());
    return cells;
  };
  return lines.map(split).filter((r) => r.length >= 2);
}

function parseCsv(raw: string): PlanRoutine[] {
  const rows = csvRows(raw);
  if (rows.length === 0) return [];
  const head = (rows[0] as string[]).map(norm);
  const col = (keys: string[]): number => head.findIndex((h) => keys.includes(h));
  let exercise = col(['exercise', 'ejercicio', 'exercisename', 'movement', 'name']);
  let routine = col(['routine', 'rutina', 'workout', 'day', 'dia', 'session']);
  let sets = col(SET_KEYS);
  let reps = col(REP_KEYS);
  let weight = col(WEIGHT_KEYS);
  const group = col(['week', 'semana', 'group', 'grupo', 'program']);
  const rest = col(REST_KEYS);
  const days = col(['weekday', 'weekdays', 'schedule']);
  const lb = head.some((h) => h === 'lbs' || h === 'lb' || h === 'weightlbs');
  let body = rows.slice(1);
  if (exercise < 0) {
    const probe = rows[0] as string[];
    if (probe.length < 3 || intOf(probe[1]) != null || intOf(probe[2]) == null) return [];
    body = rows;
    routine = 0;
    exercise = 1;
    sets = 2;
    reps = 3;
    weight = 4;
  }
  const cell = (r: string[], i: number): string => (i >= 0 && i < r.length ? (r[i] as string) : '');

  const order: string[] = [];
  const grouped = new Map<string, PlanItem[]>();
  const groups = new Map<string, string>();
  const schedule = new Map<string, number[]>();
  for (const r of body) {
    const name = cell(r, exercise);
    if (name.length === 0 || intOf(name) != null) continue;
    const g = cell(r, group);
    const key = `${g}|${cell(r, routine)}`;
    if (!grouped.has(key)) {
      order.push(key);
      grouped.set(key, []);
      groups.set(key, g);
      schedule.set(key, daysOf(cell(r, days)));
    }
    const item = blankItem(name);
    item.sets = intOf(cell(r, sets));
    item.reps = intOf(cell(r, reps));
    item.weightKg = weightOf(cell(r, weight), lb);
    item.restSec = secondsOf(cell(r, rest));
    (grouped.get(key) as PlanItem[]).push(item);
  }
  return order.map((key) => ({
    name: key.split('|').pop() as string,
    items: grouped.get(key) as PlanItem[],
    group: groups.get(key) as string,
    days: schedule.get(key) as number[],
  }));
}

export function encodePlan(plan: Record<string, unknown>): string {
  return JSON.stringify(plan, null, 2);
}

// ---- pure routine-mapping helpers (used by the state layer) --------------

/** Dart _plannedFrom: derive the PlannedSet list for a plan item. */
export function plannedSetsFromItem(item: PlanItem): PlannedSet[] {
  const explicit = item.plan.map(
    (p) =>
      new PlannedSet(
        p.reps ?? item.reps,
        p.weightKg ?? (p.kind === SetKind.warmup ? null : item.weightKg),
        setKindFrom(p.kind),
        p.sec,
        p.km,
      ),
  );
  const working = explicit.filter((p) => p.kind !== SetKind.warmup).length;
  const simple = item.reps == null && item.weightKg == null;
  const wanted = item.sets ?? (working > 0 || simple ? working : kDefaultRoutineSets);
  if (simple && explicit.length === 0) return [];
  const extra: PlannedSet[] = [];
  for (let i = working; i < Math.min(Math.max(wanted, 0), 20); i++) {
    extra.push(new PlannedSet(item.reps, item.weightKg));
  }
  return [...explicit, ...extra];
}

/**
 * Dart _planExercise (no-create path): resolve a plan item to a catalog
 * exercise. `isCustom` defaults to false (the built-in catalog has none), which
 * makes the `!isCustom(byId.id)` clause always true — i.e. a resolved id wins.
 */
export function resolvePlanItemExercise(
  item: PlanItem,
  isCustom: (id: string) => boolean = () => false,
): Exercise | null {
  const byId = item.id == null ? null : (kExerciseById.get(item.id) ?? null);
  if (byId != null && (item.name.length === 0 || !isCustom(byId.id) || byId.name === item.name)) {
    return byId;
  }
  return matchExerciseByName(item.name);
}

/** Dart previewPlan: count resolvable items and collect unmatched names. */
export function previewPlan(plans: PlanRoutine[]): { routines: number; added: number; missed: string[] } {
  let made = 0;
  let added = 0;
  const missed: string[] = [];
  for (const plan of plans) {
    let found = 0;
    for (const item of plan.items) {
      const known = resolvePlanItemExercise(item) != null || (item.muscle ?? '').length > 0;
      if (known) found++;
      else if (!missed.includes(item.name)) missed.push(item.name);
    }
    if (found > 0) made++;
    added += found;
  }
  return { routines: made, added, missed };
}
