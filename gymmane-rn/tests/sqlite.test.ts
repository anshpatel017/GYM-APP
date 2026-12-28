import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SqliteDb, be16, be32, varint, looksLikeSqlite } from '../src/services/sqlite';
import { parseFitNotes } from '../src/services/fitNotes';
import { ImportFormat } from '../src/services/importFormats';

describe('sqlite byte helpers (JS-safe, > 32-bit)', () => {
  test('varint single and multi-byte', () => {
    expect(varint(Uint8Array.from([0x05]), 0)).toEqual({ value: 5, length: 1 });
    expect(varint(Uint8Array.from([0x81, 0x00]), 0)).toEqual({ value: 128, length: 2 });
  });
  test('be16 / be32 without sign overflow', () => {
    expect(be16(Uint8Array.from([0x01, 0x02]), 0)).toBe(0x0102);
    expect(be32(Uint8Array.from([0xff, 0xff, 0xff, 0xff]), 0)).toBe(4294967295);
  });
  test('looksLikeSqlite on the fixture header', () => {
    const bytes = readFileSync(join(__dirname, 'fixtures', 'fitnotes.db'));
    expect(looksLikeSqlite(bytes)).toBe(true);
  });
});

describe('SqliteDb reads a real SQLite file', () => {
  const bytes = readFileSync(join(__dirname, 'fixtures', 'fitnotes.db'));

  test('tables and typed columns decode (TEXT/INTEGER/REAL)', () => {
    const db = SqliteDb.open(bytes);
    expect(db).not.toBeNull();
    expect(db?.has('training_log')).toBe(true);
    expect(db?.has('exercise')).toBe(true);
    const ex = db?.rows('exercise') ?? [];
    expect(ex).toHaveLength(2);
    expect(ex[0]).toMatchObject({ _id: 1, name: 'Bench Press', category_id: 1 });
    const logs = db?.rows('training_log') ?? [];
    expect(logs).toHaveLength(4);
    expect(logs[1]).toMatchObject({ reps: 5, metric_weight: 62.5 }); // REAL (float64) path
  });
});

describe('parseFitNotes end-to-end', () => {
  const bytes = readFileSync(join(__dirname, 'fixtures', 'fitnotes.db'));

  test('imports sessions, maps categories to muscles, skips reps=0, reads bodyweight', () => {
    const res = parseFitNotes(bytes);
    expect(res).not.toBeNull();
    expect(res?.format).toBe(ImportFormat.fitnotes);
    expect(res?.sessions).toHaveLength(2);

    const bench = res?.sessions[0];
    expect(bench?.exercises[0]?.name).toBe('Bench Press');
    expect(bench?.exercises[0]?.muscle).toBe('chest'); // Category 'Chest' -> chest
    expect(bench?.exercises[0]?.sets.map((s) => [s.reps, s.weightKg])).toEqual([
      [5, 60],
      [5, 62.5],
    ]);

    const squat = res?.sessions[1];
    expect(squat?.exercises[0]?.name).toBe('Squat');
    expect(squat?.exercises[0]?.muscle).toBe('quads'); // Category 'Legs' -> quads
    expect(squat?.exercises[0]?.sets).toHaveLength(1); // the reps=0 row was skipped

    expect(res?.weights).toHaveLength(1);
    expect(res?.weights[0]?.kg).toBeCloseTo(75.5, 6);
  });

  test('returns null for non-sqlite input', () => {
    expect(parseFitNotes(Uint8Array.from([1, 2, 3, 4]))).toBeNull();
  });
});
