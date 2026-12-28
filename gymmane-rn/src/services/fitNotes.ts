/** FitNotes .fitnotes (SQLite) importer, ported from lib/services/fitnotes_backup.dart. */
import { parseDate as parseIso } from '../utils/dates';
import {
  ImportFormat,
  ImportResult,
  ParsedExercise,
  ParsedSession,
  ParsedSet,
  ParsedWeight,
} from './importFormats';
import { SqliteDb, type SqliteRow } from './sqlite';

const LB_PER_KG = 2.2046226218;

const CATEGORY_MUSCLE: Record<string, string> = {
  shoulders: 'shoulders',
  chest: 'chest',
  back: 'back',
  biceps: 'biceps',
  triceps: 'triceps',
  forearms: 'forearm',
  abs: 'abdomen',
  core: 'abdomen',
  legs: 'quads',
  calves: 'calves',
  glutes: 'glutes',
  hamstrings: 'hamstrings',
  quads: 'quads',
  traps: 'trapezius',
};

const intOf = (v: unknown): number =>
  typeof v === 'number' ? Math.trunc(v) : typeof v === 'string' ? Number.parseInt(v, 10) || 0 : 0;
const doubleOf = (v: unknown): number =>
  typeof v === 'number' ? v : typeof v === 'string' ? Number.parseFloat(v) || 0 : 0;
const textOf = (v: unknown): string => (typeof v === 'string' ? v : '');
const dateOf = (s: string): Date | null => (s.length === 0 ? null : parseIso(s.replace(' ', 'T')));
const dayId = (d: Date): string => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function parseFitNotes(bytes: ArrayLike<number>): ImportResult | null {
  const db = SqliteDb.open(bytes);
  if (db == null || !db.has('training_log') || !db.has('exercise')) return null;

  const categories = new Map<number, string>();
  for (const c of db.rows('Category')) categories.set(intOf(c['_id']), textOf(c['name']));

  const exercises = new Map<number, { name: string; muscle: string | null }>();
  for (const e of db.rows('exercise')) {
    const cat = (categories.get(intOf(e['category_id'])) ?? '').toLowerCase();
    exercises.set(intOf(e['_id']), { name: textOf(e['name']), muscle: CATEGORY_MUSCLE[cat] ?? null });
  }

  const byDay = new Map<string, ParsedSession>();
  const perDay = new Map<string, Map<string, ParsedExercise>>();

  for (const log of db.rows('training_log')) {
    const reps = intOf(log['reps']);
    if (reps <= 0) continue;
    const date = dateOf(textOf(log['date']));
    if (date == null) continue;
    const exercise = exercises.get(intOf(log['exercise_id']));
    if (exercise == null || exercise.name.length === 0) continue;

    const day = dayId(date);
    let session = byDay.get(day);
    if (session == null) {
      session = new ParsedSession(date, 0);
      byDay.set(day, session);
    }
    let slot = perDay.get(day);
    if (slot == null) {
      slot = new Map();
      perDay.set(day, slot);
    }
    let parsed = slot.get(exercise.name);
    if (parsed == null) {
      parsed = new ParsedExercise(exercise.name, exercise.muscle);
      session.exercises.push(parsed);
      slot.set(exercise.name, parsed);
    }
    parsed.sets.push(new ParsedSet(reps, doubleOf(log['metric_weight'])));
  }

  return new ImportResult(ImportFormat.fitnotes, [...byDay.values()], weightsOf(db));
}

function weightsOf(db: SqliteDb): ParsedWeight[] {
  if (!db.has('MeasurementRecord') || !db.has('Measurement')) return [];

  const units = new Map<number, string>();
  for (const u of db.rows('MeasurementUnit')) {
    units.set(intOf(u['_id']), textOf(u['short_name']).toLowerCase());
  }
  let bodyweightId: number | null = null;
  let inLb = false;
  for (const m of db.rows('Measurement')) {
    if (textOf(m['name']).toLowerCase() !== 'bodyweight') continue;
    bodyweightId = intOf(m['_id']);
    inLb = (units.get(intOf(m['unit_id'])) ?? '').startsWith('lb');
  }
  if (bodyweightId == null) return [];

  const out: ParsedWeight[] = [];
  for (const r of db.rows('MeasurementRecord') as SqliteRow[]) {
    if (intOf(r['measurement_id']) !== bodyweightId) continue;
    const date = dateOf(textOf(r['date']));
    const value = doubleOf(r['value']);
    if (date == null || value <= 0) continue;
    out.push(new ParsedWeight(date, inLb ? value / LB_PER_KG : value));
  }
  return out;
}
