/**
 * Dart parity for the Moment model (lib/state/moments_state.dart) and the
 * store actions around it.
 */
import { Moment } from '../src/models';
import { loadCollections, saveCollections } from '../src/persistence/collections';
import type { Json } from '../src/models/json';

describe('Moment', () => {
  it('writes Dart’s compact keys, omitting an empty note', () => {
    const m = new Moment(new Date(2026, 9, 2, 8, 30), 'moment-1-0.jpg');
    const j = m.toJson();
    expect(j['f']).toBe('moment-1-0.jpg');
    expect(typeof j['d']).toBe('string');
    expect('n' in j).toBe(false);
  });

  it('keeps a note when there is one', () => {
    const j = new Moment(new Date(2026, 9, 2), 'a.jpg', 'leg day').toJson();
    expect(j['n']).toBe('leg day');
  });

  it('round-trips through JSON', () => {
    const m = new Moment(new Date(2026, 9, 2, 8, 30), 'a.jpg', 'note');
    const back = Moment.fromJson(m.toJson());
    expect(back.file).toBe('a.jpg');
    expect(back.note).toBe('note');
    expect(back.date.getTime()).toBe(m.date.getTime());
  });

  it('falls back to now on an unparseable date, as Dart does', () => {
    const before = Date.now();
    const m = Moment.fromJson({ f: 'a.jpg', d: 'not a date' });
    expect(m.date.getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it('tolerates a missing file rather than throwing', () => {
    expect(Moment.fromJson({}).file).toBe('');
  });
});

describe('moments in the persisted document', () => {
  it('loads and saves under Dart’s `moments` key', () => {
    const doc: Json = {
      moments: [{ d: '2026-10-02T08:30:00.000', f: 'a.jpg', n: 'hi' }],
    };
    const c = loadCollections(doc);
    expect(c.moments).toHaveLength(1);
    expect(c.moments[0]!.file).toBe('a.jpg');
    const out = saveCollections(doc, c);
    expect(out['moments']).toEqual(doc['moments']);
  });

  it('gives an empty list when the key is absent', () => {
    expect(loadCollections({}).moments).toEqual([]);
  });
});

/**
 * Dart parity for the backup archive's media layout (backup_zip.dart).
 */
import { momentEntryPath, timelineEntryPath, extOfName } from '../src/services/backupZip';

describe('backup media paths', () => {
  it('lays timeline shots out by day and pose, as Dart does', () => {
    expect(timelineEntryPath(new Date(2026, 9, 2), 'front', 'front-123-0.jpg')).toBe(
      'timeline/2026-10-02/front.jpg',
    );
  });

  it('numbers moments from 1 within the archive', () => {
    expect(momentEntryPath(new Date(2026, 9, 2), 1, 'moment-1-0.png')).toBe(
      'moments/2026-10-02-1.png',
    );
    expect(momentEntryPath(new Date(2026, 9, 2), 2, 'moment-1-1.jpg')).toBe(
      'moments/2026-10-02-2.jpg',
    );
  });

  it('falls back to Dart’s dat extension', () => {
    expect(extOfName('noext')).toBe('dat');
    expect(momentEntryPath(new Date(2026, 9, 2), 1, 'noext')).toBe('moments/2026-10-02-1.dat');
  });

  it('lowercases the extension', () => {
    expect(extOfName('A.JPEG')).toBe('jpeg');
  });
});
