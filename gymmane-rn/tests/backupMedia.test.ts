/**
 * The photo files must survive a backup round-trip. Before G2 the archive held
 * only the JSON, so a restore kept the file *names* and lost every image.
 */
import { buildBackupBytes, readBackupDoc, readBackupMedia } from '../src/services/backup';
import { backupMediaPaths } from '../src/services/backupZip';
import { kPoses } from '../src/models';
import type { Json } from '../src/models/json';

const bytesOf = (s: string): Uint8Array => Uint8Array.from([...s].map((c) => c.charCodeAt(0)));

describe('backupMediaPaths', () => {
  it('walks the poses per entry and numbers the moments from 1', () => {
    const map = backupMediaPaths({
      shots: [
        { date: new Date(2026, 0, 2), shots: { front: 'f1.jpg', back: 'b1.jpg' } },
        { date: new Date(2026, 1, 3), shots: { front: 'f2.png' } },
      ],
      moments: [
        { date: new Date(2026, 2, 4), file: 'm1.jpg' },
        { date: new Date(2026, 2, 5), file: 'm2.jpg' },
      ],
      poses: kPoses,
    });
    expect(map.get('f1.jpg')).toBe('timeline/2026-01-02/front.jpg');
    expect(map.get('b1.jpg')).toBe('timeline/2026-01-02/back.jpg');
    expect(map.get('f2.png')).toBe('timeline/2026-02-03/front.png');
    expect(map.get('m1.jpg')).toBe('moments/2026-03-04-1.jpg');
    expect(map.get('m2.jpg')).toBe('moments/2026-03-05-2.jpg');
  });

  it('writes a file shared by two entries only once', () => {
    const map = backupMediaPaths({
      shots: [
        { date: new Date(2026, 0, 2), shots: { front: 'same.jpg' } },
        { date: new Date(2026, 0, 3), shots: { front: 'same.jpg' } },
      ],
      moments: [],
      poses: kPoses,
    });
    expect(map.size).toBe(1);
    expect(map.get('same.jpg')).toBe('timeline/2026-01-02/front.jpg');
  });

  it('skips an empty filename', () => {
    const map = backupMediaPaths({
      shots: [{ date: new Date(2026, 0, 2), shots: { front: '' } }],
      moments: [{ date: new Date(2026, 0, 2), file: '' }],
      poses: kPoses,
    });
    expect(map.size).toBe(0);
  });
});

describe('media survives the archive round-trip', () => {
  const doc: Json = { moments: [{ d: '2026-03-04T00:00:00.000', f: 'm1.jpg' }] };

  it('carries the bytes out and reads them back under the same basename', () => {
    const wanted = backupMediaPaths({
      shots: [],
      moments: [{ date: new Date(2026, 2, 4), file: 'm1.jpg' }],
      poses: kPoses,
    });
    const payload = bytesOf('not-really-a-jpeg-but-bytes');
    const zip = buildBackupBytes(doc, [{ name: wanted.get('m1.jpg')!, bytes: payload }]);

    // the document still round-trips
    expect(readBackupDoc(zip)).toEqual(doc);

    // and so do the image bytes
    const back = readBackupMedia(zip, wanted);
    expect(back.get('m1.jpg')).toEqual(payload);
  });

  it('is unbothered by an archive with no media, as a web backup has none', () => {
    const zip = buildBackupBytes(doc);
    expect(readBackupDoc(zip)).toEqual(doc);
    expect(readBackupMedia(zip, new Map([['m1.jpg', 'moments/2026-03-04-1.jpg']])).size).toBe(0);
  });
});
