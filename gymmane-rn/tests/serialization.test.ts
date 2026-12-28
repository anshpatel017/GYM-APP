import { loadCollections, saveCollections, finite } from '../src/persistence/collections';
import { LoggedSet, SetKind } from '../src/models/workout';
import type { Json } from '../src/models/json';

/** A representative persisted document using GymMane's exact compact keys. */
const doc: Json = {
  theme: 'amoled', // not owned by collections — must be preserved untouched
  units: 'kg',
  profile: {
    name: 'Pat',
    sex: 'female',
    age: 30,
    h: 165,
    w: 62.5,
    act: 1.375,
    goal: 5,
    badge: 'blue',
    since: '2025-01-15T00:00:00.000',
  },
  sessions: [
    {
      d: '2026-10-20T18:30:00.000',
      dur: 3600,
      ex: [
        {
          id: 'EIeI8Vf',
          n: 'Barbell Bench Press',
          p: 'chest',
          s: [
            { r: 5, w: 60 },
            { r: 5, w: 62.5, e: 8 },
            { r: 8, w: 40, k: 1 },
          ],
        },
      ],
      r: 'rout1',
      n: 'Push',
    },
  ],
  bodyweight: [{ d: '2026-10-01T07:00:00.000', kg: 75.2 }],
  routines: [
    {
      id: 'rout1',
      n: 'Push',
      ex: ['EIeI8Vf'],
      s: { EIeI8Vf: 3 },
      r: { EIeI8Vf: 120 },
      c: ['EIeI8Vf'],
      g: 'PPL',
      k: 2,
      p: { EIeI8Vf: [{ r: 5, w: 60 }, { r: 5, k: 1 }] },
    },
  ],
  notes: [
    {
      id: 'n1',
      x: 'EIeI8Vf',
      d: '2026-10-20T00:00:00.000',
      k: 3,
      t: 'tweak\ngrip',
      c: '2026-10-20T19:00:00.000',
      m: ['a.jpg'],
    },
  ],
  places: [{ id: 'p1', n: 'Home', e: ['Barbell', 'Bodyweight'], p: { '20': 1, '2.5': 4 }, b: 20 }],
  measures: [{ d: '2026-10-01T00:00:00.000', k: 'waist', v: 82 }],
  shots: [{ id: 's1', d: '2026-10-01T00:00:00.000', s: { front: 'f.jpg' }, w: 75, n: 'start' }],
  // Dart Moment: {'d': iso, 'f': basename, and 'n' only when the note is set}.
  moments: [
    { d: '2026-10-02T08:30:00.000', f: 'moment-1730000000000-0.jpg', n: 'leg day' },
    { d: '2026-10-03T09:00:00.000', f: 'moment-1730000000001-1.jpg' },
  ],
  custom: [
    {
      id: 'cust1',
      n: 'My Curl',
      p: 'biceps',
      e: 'Dumbbell',
      d: 'Beginner',
      s: ['forearm'],
      st: ['step one'],
      ty: 'strength',
    },
  ],
};

describe('data-format compatibility (compact keys preserved)', () => {
  test('load → save round-trips every owned collection exactly', () => {
    const loaded = loadCollections(doc);
    const out = saveCollections(doc, loaded);
    expect(out).toEqual(doc);
  });

  test('unknown keys survive a round-trip', () => {
    const out = saveCollections(doc, loadCollections(doc));
    expect(out['theme']).toBe('amoled');
    expect(out['units']).toBe('kg');
  });

  test('survives a JSON stringify/parse cycle', () => {
    const out = saveCollections(doc, loadCollections(doc));
    const reparsed = JSON.parse(JSON.stringify(out)) as Json;
    expect(reparsed).toEqual(doc);
  });

  test('normal set omits "k"; warmup set keeps "k":1', () => {
    expect(new LoggedSet(5, 60).toJson()).toEqual({ r: 5, w: 60 });
    expect(new LoggedSet(8, 40, SetKind.warmup).toJson()).toEqual({ r: 8, w: 40, k: 1 });
  });

  test('finite() zeroes non-finite numbers like Store.finite()', () => {
    expect(finite({ a: Number.POSITIVE_INFINITY, b: [Number.NaN, 2], c: 'x' })).toEqual({
      a: 0,
      b: [0, 2],
      c: 'x',
    });
  });
});
