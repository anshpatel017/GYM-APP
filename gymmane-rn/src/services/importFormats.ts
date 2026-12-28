/**
 * Workout CSV / openGym importer, ported 1:1 from lib/services/workout_import.dart.
 * Pure string/JSON parsing — no file or zip I/O (callers decode zips and pass
 * entries to `weightCsvFromZip`).
 */
import { kOpenGymIds } from '../catalog/openGymIds';
import { parseDate as parseIso } from '../utils/dates';

const LB_PER_KG = 2.2046226218;

export enum ImportFormat {
  hevy = 'hevy',
  strong = 'strong',
  lyfta = 'lyfta',
  fitbod = 'fitbod',
  fitnotes = 'fitnotes',
  gymmane = 'gymmane',
  openGym = 'openGym',
  generic = 'generic',
  hevyWeights = 'hevyWeights',
  strongWeights = 'strongWeights',
  weights = 'weights',
  unknown = 'unknown',
}

export function isWeightsFormat(f: ImportFormat): boolean {
  return f === ImportFormat.hevyWeights || f === ImportFormat.strongWeights || f === ImportFormat.weights;
}

export class ParsedSet {
  constructor(
    public readonly reps: number,
    public readonly weightKg: number,
    public readonly rpe: number | null = null,
  ) {}
}
export class ParsedWeight {
  constructor(
    public readonly date: Date,
    public readonly kg: number,
  ) {}
}
export class ParsedExercise {
  readonly sets: ParsedSet[] = [];
  constructor(
    public readonly name: string,
    public readonly muscle: string | null,
    public readonly id: string | null = null,
  ) {}
}
export class ParsedSession {
  readonly exercises: ParsedExercise[] = [];
  constructor(
    public readonly date: Date,
    public readonly durationSec: number,
  ) {}
}
export class ImportResult {
  constructor(
    public readonly format: ImportFormat,
    public readonly sessions: ParsedSession[],
    public readonly weights: ParsedWeight[] = [],
  ) {}
  get isEmpty(): boolean {
    return this.sessions.length === 0 && this.weights.length === 0;
  }
}

interface Fmt {
  date: string[];
  exercise: string[];
  reps: string[];
  weightKg: string[];
  weightLb: string[];
  weightPlain?: string[];
  group?: string[];
  muscle?: string[];
  endDate?: string[];
  durationText?: string[];
  durationSec?: string[];
  setType?: string[];
  warmupFlag?: string[];
}
const RPE_COLS = ['rpe'];
const RIR_COLS = ['rir'];
const EFFORT_COLS = ['rir/rpe', 'rpe/rir'];

const GENERIC_DATE = ['date', 'fecha', 'datum', 'data', 'day', 'dia', 'día', 'timestamp', 'start_time', 'time'];
const GENERIC_EXERCISE = [
  'exercise', 'exercise name', 'exercise_name', 'ejercicio', 'exercicio', 'exercício',
  'übung', 'ubung', 'uebung', 'esercizio', 'exercice', 'name', 'nombre',
];
const GENERIC_REP = [
  'reps', 'rep', 'repetitions', 'repeticiones', 'repetições', 'repeticoes',
  'wiederholungen', 'ripetizioni', 'répétitions', 'repetitions_count',
];
const GENERIC_WEIGHT = ['weight', 'peso', 'gewicht', 'poids', 'carga'];
const ANY_WEIGHT = ['weight (kg)', 'weight (lbs)', 'weight (lb)', 'weight', 'weight_kg'];
const WEIGHT_KG = ['weight_kg', 'weight (kg)', 'weight kg', 'peso (kg)'];
const WEIGHT_LB = ['weight_lbs', 'weight_lb', 'weight (lbs)', 'weight (lb)', 'weight lbs'];
const DATE_COLS = ['date', 'fecha', 'start_time', 'time'];

const FORMATS: Partial<Record<ImportFormat, Fmt>> = {
  [ImportFormat.hevy]: {
    date: ['start_time'], endDate: ['end_time'], group: ['title'], exercise: ['exercise_title'],
    reps: ['reps'], weightKg: ['weight_kg'], weightLb: ['weight_lbs', 'weight_lb'], setType: ['set_type'],
  },
  [ImportFormat.strong]: {
    date: ['date'], group: ['workout #', 'workout name'], exercise: ['exercise name'], reps: ['reps'],
    weightKg: ['weight (kg)'], weightLb: ['weight (lbs)', 'weight (lb)'], weightPlain: ['weight'],
    durationText: ['duration'], durationSec: ['duration (sec)', 'duration (seconds)'],
  },
  [ImportFormat.lyfta]: {
    date: ['date'], group: ['title'], exercise: ['exercise'], reps: ['reps'], weightKg: [], weightLb: [],
    weightPlain: ['weight'], durationText: ['duration'], setType: ['set type'],
  },
  [ImportFormat.fitbod]: {
    date: ['date'], exercise: ['exercise'], reps: ['reps'], weightKg: ['weight(kg)', 'weight (kg)'],
    weightLb: ['weight(lbs)', 'weight(lb)', 'weight (lbs)'], warmupFlag: ['iswarmup'],
  },
  [ImportFormat.fitnotes]: {
    date: ['date'], exercise: ['exercise'], reps: ['reps'], weightKg: ['weight (kg)'],
    weightLb: ['weight (lbs)', 'weight (lb)'], weightPlain: ['weight'], muscle: ['category'],
  },
  [ImportFormat.gymmane]: {
    date: ['date'], exercise: ['exercise'], reps: ['reps'], weightKg: ['weight_kg'], weightLb: [], muscle: ['muscle'],
  },
  [ImportFormat.generic]: {
    date: GENERIC_DATE, exercise: GENERIC_EXERCISE, reps: GENERIC_REP, weightKg: WEIGHT_KG,
    weightLb: WEIGHT_LB, weightPlain: GENERIC_WEIGHT,
    group: ['workout', 'routine', 'rutina', 'plan', 'entrenamiento', 'training'],
    muscle: ['category', 'muscle', 'categoria', 'categoría', 'musculo', 'músculo'],
  },
};

const norm = (s: string): string => s.trim().toLowerCase();
const dayId = (d: Date): string => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

function pick(cols: string[], candidates: readonly string[] | undefined): string | null {
  for (const c of candidates ?? []) if (cols.includes(c)) return c;
  return null;
}

function firstLine(csv: string): string | null {
  for (const line of csv.split('\n')) if (line.trim().length > 0) return line;
  return null;
}
function delimiter(csv: string): string {
  return (firstLine(csv) ?? '').includes(';') ? ';' : ',';
}
function splitLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i] as string;
    if (quoted) {
      if (c === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) {
      out.push(field);
      field = '';
    } else field += c;
  }
  out.push(field);
  return out;
}
function header(csv: string): string[] {
  const line = firstLine(csv);
  if (line == null) return [];
  return splitLine(line, delimiter(csv)).map(norm);
}
function rows(text: string, delim: string): string[][] {
  const result: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let i = 0;
  const n = text.length;
  const endField = (): void => {
    row.push(field);
    field = '';
  };
  const endRow = (): void => {
    endField();
    if (row.length > 1 || (row[0] ?? '').trim().length > 0) result.push(row);
    row = [];
  };
  while (i < n) {
    const c = text[i] as string;
    if (quoted) {
      if (c === '"') {
        if (i + 1 < n && text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
    if (c === '"') {
      quoted = true;
      i++;
      continue;
    }
    if (c === delim) {
      endField();
      i++;
      continue;
    }
    if (c === '\n' || c === '\r') {
      if (c === '\r' && i + 1 < n && text[i + 1] === '\n') i++;
      endRow();
      i++;
      continue;
    }
    field += c;
    i++;
  }
  if (field.length > 0 || row.length > 0) endRow();
  return result;
}

function numberOf(raw: string): number | null {
  if (raw.length === 0) return null;
  const s = raw.replace(/,/g, '.');
  return /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s) ? Number(s) : null;
}
function intOf(raw: string): number | null {
  return /^[+-]?\d+$/.test(raw) ? Number(raw) : null;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};
function parseDate(s: string): Date | null {
  if (s.length === 0) return null;
  const iso = parseIso(s.replace(' ', 'T'));
  if (iso != null) return iso;
  const m = s
    .trim()
    .match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2}))?/);
  if (m == null) return null;
  const month = MONTHS[(m[2] as string).toLowerCase()];
  if (month == null) return null;
  return new Date(
    Number(m[3]),
    month - 1,
    Number(m[1]),
    m[4] ? Number(m[4]) : 0,
    m[5] ? Number(m[5]) : 0,
  );
}
function parseDuration(s: string): number {
  if (s.length === 0) return 0;
  const clock = s.trim().match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (clock) {
    const a = Number(clock[1]);
    const b = Number(clock[2]);
    return clock[3] == null ? a * 60 + b : a * 3600 + b * 60 + Number(clock[3]);
  }
  let seconds = 0;
  const h = s.match(/(\d+)\s*h/);
  const mm = s.match(/(\d+)\s*m/);
  if (h) seconds += Number(h[1]) * 3600;
  if (mm) seconds += Number(mm[1]) * 60;
  return seconds;
}

function weightKgOf(kg: string, lb: string, plain: string, plainIsLb: boolean): number {
  const inKg = numberOf(kg);
  if (inKg != null) return inKg;
  const inLb = numberOf(lb);
  if (inLb != null) return inLb / LB_PER_KG;
  const raw = numberOf(plain) ?? 0;
  return plainIsLb ? raw / LB_PER_KG : raw;
}

function effortOf(rpe: string, rir: string, either: string): number | null {
  const read = (v: string): number | null => numberOf(v);
  const r = read(rpe);
  if (r != null && r >= 1 && r <= 10) return r;
  const left = read(rir);
  if (left != null && left >= 0 && left <= 9) return 10 - left;
  const mixed = read(either);
  if (mixed == null || mixed < 0 || mixed > 10) return null;
  return mixed >= 6 ? mixed : 10 - mixed;
}

interface OpenGymBackup {
  [key: string]: unknown;
}
function backupOf(text: string): OpenGymBackup | null {
  const head = text.replace(/^\s+/, '');
  if (!head.startsWith('{')) return null;
  let decoded: unknown;
  try {
    decoded = JSON.parse(head);
  } catch {
    return null;
  }
  if (decoded == null || typeof decoded !== 'object') return null;
  const map = decoded as OpenGymBackup;
  return Array.isArray(map['workouts']) && Array.isArray(map['routines']) ? map : null;
}

export function detectFormat(csv: string): ImportFormat {
  if (backupOf(csv) != null) return ImportFormat.openGym;
  const cols = header(csv);
  if (cols.length === 0) return ImportFormat.unknown;
  if (cols.includes('exercise_title') && cols.includes('start_time')) return ImportFormat.hevy;
  if (cols.includes('exercise name') && cols.includes('set order')) return ImportFormat.strong;
  if (
    cols.includes('exercise') &&
    cols.includes('set type') &&
    cols.includes('title') &&
    (cols.includes('rir/rpe') || cols.some((c) => c.startsWith('recordlevel')))
  ) {
    return ImportFormat.lyfta;
  }
  if (cols.includes('exercise') && cols.includes('reps') && cols.includes('iswarmup')) {
    return ImportFormat.fitbod;
  }
  if (cols.includes('weight_kg') && (cols.includes('est_1rm_kg') || cols.includes('volume_kg'))) {
    return ImportFormat.gymmane;
  }
  if (cols.includes('exercise') && cols.includes('category') && pick(cols, ANY_WEIGHT) != null) {
    return ImportFormat.fitnotes;
  }
  const exerciseCol = pick(cols, GENERIC_EXERCISE);
  const repsCol = pick(cols, GENERIC_REP);
  const genericDate = pick(cols, GENERIC_DATE);
  if (exerciseCol != null && repsCol != null && genericDate != null) return ImportFormat.generic;
  const hasExercise = cols.some((c) => c.includes('exercise') || c.includes('ejercicio'));
  const dateCol = pick(cols, DATE_COLS);
  const weightCol = pick(cols, [...WEIGHT_KG, ...WEIGHT_LB, 'weight', 'peso']);
  if (!hasExercise && dateCol != null && weightCol != null) {
    if (cols.includes('fat_percent') || (cols.includes('weight_lbs') && cols.length > 3)) {
      return ImportFormat.hevyWeights;
    }
    if (cols.length <= 3) return ImportFormat.strongWeights;
    return ImportFormat.weights;
  }
  return ImportFormat.unknown;
}

export function needsUnitChoice(csv: string): boolean {
  const format = detectFormat(csv);
  const cols = header(csv);
  if (isWeightsFormat(format)) {
    if (pick(cols, WEIGHT_KG) != null || pick(cols, WEIGHT_LB) != null) return false;
    return pick(cols, ['weight', 'peso']) != null;
  }
  const fmt = FORMATS[format];
  if (fmt == null) return false;
  if (pick(cols, fmt.weightKg) != null || pick(cols, fmt.weightLb) != null) return false;
  return pick(cols, fmt.weightPlain ?? []) != null;
}

/** `entries` are the decoded CSV members of a zip (name + text). */
export function weightCsvFromZip(entries: Array<{ name: string; text: string }>): string | null {
  let best: string | null = null;
  for (const file of entries) {
    const name = (file.name.split('/').pop() ?? '').toLowerCase();
    if (!name.endsWith('.csv')) continue;
    if (!name.includes('weight') && !name.includes('peso')) continue;
    if (name.includes('percentage') || name.includes('fat')) continue;
    best = file.text;
    if (name === 'weight.csv') break;
  }
  return best;
}

export function parseWeights(csv: string, isLb = false): ParsedWeight[] {
  const rs = rows(csv, delimiter(csv));
  if (rs.length < 2) return [];
  const index: Record<string, number> = {};
  const firstRow = rs[0] as string[];
  for (let i = 0; i < firstRow.length; i++) index[norm(firstRow[i] as string)] = i;
  const cols = Object.keys(index);

  const dateCol = pick(cols, DATE_COLS);
  if (dateCol == null) return [];
  const kgCol = pick(cols, WEIGHT_KG);
  const lbCol = pick(cols, WEIGHT_LB);
  const plainCol = kgCol == null && lbCol == null ? pick(cols, ['weight', 'peso']) : null;
  if (kgCol == null && lbCol == null && plainCol == null) return [];

  const cell = (row: string[], name: string | null): string => {
    const i = name == null ? undefined : index[name];
    return i == null || i >= row.length ? '' : (row[i] as string).trim();
  };

  const out: ParsedWeight[] = [];
  for (const row of rs.slice(1)) {
    const date = parseDate(cell(row, dateCol));
    if (date == null) continue;
    const kg = weightKgOf(cell(row, kgCol), cell(row, lbCol), cell(row, plainCol), isLb);
    if (kg <= 0) continue;
    out.push(new ParsedWeight(date, kg));
  }
  return out;
}

export function parseImport(csv: string, isLb = false): ImportResult {
  const format = detectFormat(csv);
  if (format === ImportFormat.openGym) return parseOpenGym(backupOf(csv) as OpenGymBackup);
  if (isWeightsFormat(format)) return new ImportResult(format, [], parseWeights(csv, isLb));
  const fmt = FORMATS[format];
  if (fmt == null) return new ImportResult(format, []);

  const rs = rows(csv, delimiter(csv));
  if (rs.length < 2) return new ImportResult(format, []);
  const index: Record<string, number> = {};
  const firstRow = rs[0] as string[];
  for (let i = 0; i < firstRow.length; i++) index[norm(firstRow[i] as string)] = i;
  const cols = Object.keys(index);

  const cell = (row: string[], names: readonly string[] | undefined): string => {
    const name = pick(cols, names ?? []);
    const i = name == null ? undefined : index[name];
    return i == null || i >= row.length ? '' : (row[i] as string).trim();
  };

  const kgCol = pick(cols, fmt.weightKg);
  const lbCol = pick(cols, fmt.weightLb);
  const plainCol = pick(cols, fmt.weightPlain ?? []);

  const sessions = new Map<string, ParsedSession>();
  const exercisesOf = new Map<string, Map<string, ParsedExercise>>();

  for (const row of rs.slice(1)) {
    const reps = intOf(cell(row, fmt.reps)) ?? 0;
    if (reps <= 0) continue;
    const setType = norm(cell(row, fmt.setType));
    if (setType.startsWith('warmup') || setType.startsWith('warm_up') || norm(cell(row, fmt.warmupFlag)) === 'true') {
      continue;
    }
    const date = parseDate(cell(row, fmt.date));
    if (date == null) continue;
    const name = cell(row, fmt.exercise);
    if (name.length === 0) continue;

    const kg = weightKgOf(
      kgCol == null ? '' : cell(row, [kgCol]),
      lbCol == null ? '' : cell(row, [lbCol]),
      plainCol == null ? '' : cell(row, [plainCol]),
      isLb,
    );
    const group = cell(row, fmt.group);
    const key = group.length > 0 ? `${dayId(date)}|${group}` : dayId(date);

    let session = sessions.get(key);
    if (session == null) {
      const end = parseDate(cell(row, fmt.endDate));
      const span = end == null ? 0 : Math.trunc((end.getTime() - date.getTime()) / 1000);
      if (span > 0) session = new ParsedSession(date, span);
      else {
        const secs = intOf(cell(row, fmt.durationSec)) ?? 0;
        session = new ParsedSession(date, secs > 0 ? secs : parseDuration(cell(row, fmt.durationText)));
      }
      sessions.set(key, session);
    }
    let exercises = exercisesOf.get(key);
    if (exercises == null) {
      exercises = new Map();
      exercisesOf.set(key, exercises);
    }
    let exercise = exercises.get(name);
    if (exercise == null) {
      const muscle = cell(row, fmt.muscle);
      exercise = new ParsedExercise(name, muscle.length === 0 ? null : muscle);
      session.exercises.push(exercise);
      exercises.set(name, exercise);
    }
    exercise.sets.push(
      new ParsedSet(reps, kg, effortOf(cell(row, RPE_COLS), cell(row, RIR_COLS), cell(row, EFFORT_COLS))),
    );
  }

  return new ImportResult(format, [...sessions.values()]);
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function asRecord(v: unknown): Record<string, unknown> | null {
  return v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}
function asNum(v: unknown): number | null {
  return typeof v === 'number' ? v : null;
}

function parseOpenGym(backup: OpenGymBackup): ImportResult {
  const isLb = norm((backup['unit'] as string | undefined) ?? 'kg').startsWith('lb');
  const custom: Record<string, string> = {};
  for (const entry of asArray(backup['customEx'])) {
    const m = asRecord(entry);
    if (m == null) continue;
    const id = m['id'];
    const name = m['n'];
    if (typeof id === 'string' && typeof name === 'string' && name.trim().length > 0) custom[id] = name.trim();
  }

  const sessions: ParsedSession[] = [];
  for (const raw of asArray(backup['workouts'])) {
    const workout = asRecord(raw);
    if (workout == null) continue;
    const date = openGymDate(workout);
    if (date == null) continue;
    const session = new ParsedSession(date, openGymDuration(workout));
    for (const rawEntry of asArray(workout['entries'])) {
      const entry = asRecord(rawEntry);
      if (entry == null) continue;
      const sourceId = entry['id'];
      if (typeof sourceId !== 'string') continue;
      const localId = kOpenGymIds[sourceId] ?? null;
      const name = custom[sourceId] ?? '';
      if (localId == null && name.length === 0) continue;
      const exercise = new ParsedExercise(name, null, localId);
      for (const rawSet of asArray(entry['sets'])) {
        const set = asRecord(rawSet);
        if (set == null) continue;
        if (set['done'] !== true) continue;
        if (set['phase'] === 'warmup' || set['warmup'] === true) continue;
        const reps = asNum(set['r']) == null ? 0 : Math.trunc(asNum(set['r']) as number);
        if (reps <= 0) continue;
        const weight = asNum(set['w']) ?? 0;
        exercise.sets.push(new ParsedSet(reps, isLb ? weight / LB_PER_KG : weight));
      }
      if (exercise.sets.length > 0) session.exercises.push(exercise);
    }
    if (session.exercises.length > 0) sessions.push(session);
  }

  const weights: ParsedWeight[] = [];
  for (const raw of asArray(backup['bodyweight'])) {
    const m = asRecord(raw);
    if (m == null) continue;
    const date = parseDate((m['d'] as string | undefined) ?? '');
    const value = asNum(m['w']) ?? 0;
    if (date == null || value <= 0) continue;
    weights.push(new ParsedWeight(date, isLb ? value / LB_PER_KG : value));
  }

  return new ImportResult(ImportFormat.openGym, sessions, weights);
}

function openGymDate(workout: Record<string, unknown>): Date | null {
  const start = asNum(workout['start']) == null ? null : Math.trunc(asNum(workout['start']) as number);
  const day = parseDate((workout['d'] as string | undefined) ?? '');
  if (start != null && start > 0) {
    const stamp = new Date(start);
    if (day == null || dayId(stamp) === dayId(day)) return stamp;
  }
  return day;
}
function openGymDuration(workout: Record<string, unknown>): number {
  const start = asNum(workout['start']) == null ? 0 : Math.trunc(asNum(workout['start']) as number);
  const end = asNum(workout['end']) == null ? 0 : Math.trunc(asNum(workout['end']) as number);
  if (start <= 0 || end <= start) return 0;
  const seconds = Math.trunc((end - start) / 1000);
  return seconds > 24 * 3600 ? 0 : seconds;
}
