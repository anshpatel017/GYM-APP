import { crc32, unzip, utf8Decode, utf8Encode, zipStore } from '../src/services/zip';
import { backupFileName, buildBackupBytes, readBackupDoc } from '../src/services/backup';
import { kBackupJsonEntry } from '../src/services/backupZip';
import { store } from '../src/state/store';
import { MemoryBlobStorage } from '../src/platform/storage';

describe('zip codec (STORE)', () => {
  test('crc32 matches the standard "123456789" check value', () => {
    expect(crc32(utf8Encode('123456789'))).toBe(0xcbf43926);
  });

  test('zip has the PK signatures and round-trips a single entry', () => {
    const payload = utf8Encode('hello gymmane');
    const zip = zipStore([{ name: 'a.txt', bytes: payload }]);
    // local file header magic
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    expect(zip[2]).toBe(0x03);
    expect(zip[3]).toBe(0x04);
    const out = unzip(zip);
    expect(out.has('a.txt')).toBe(true);
    expect(utf8Decode(out.get('a.txt')!)).toBe('hello gymmane');
  });

  test('round-trips several entries including nested paths and unicode', () => {
    const files = [
      { name: 'gymmane.json', bytes: utf8Encode('{"a":1}') },
      { name: 'images/chest.jpg', bytes: new Uint8Array([1, 2, 3, 255, 0, 128]) },
      { name: 'niño.txt', bytes: utf8Encode('café ☕ 日本語') },
    ];
    const out = unzip(zipStore(files));
    expect(out.size).toBe(3);
    expect(utf8Decode(out.get('gymmane.json')!)).toBe('{"a":1}');
    expect([...out.get('images/chest.jpg')!]).toEqual([1, 2, 3, 255, 0, 128]);
    expect(utf8Decode(out.get('niño.txt')!)).toBe('café ☕ 日本語');
  });

  test('unzip returns empty on non-zip input', () => {
    expect(unzip(new Uint8Array([1, 2, 3, 4])).size).toBe(0);
  });
});

describe('backup document', () => {
  test('buildBackupBytes puts the document under gymmane.json and reads back equal', () => {
    const doc = { units: 'lb', rest: 120, nested: { a: [1, 2, 3] }, moments: { keep: 'me' } };
    const bytes = buildBackupBytes(doc);
    const entries = unzip(bytes);
    expect(entries.has(kBackupJsonEntry)).toBe(true);
    expect(readBackupDoc(bytes)).toEqual(doc);
  });

  test('readBackupDoc finds the json even when nested, and null on junk', () => {
    const doc = { units: 'kg' };
    const nested = zipStore([{ name: 'backup/gymmane.json', bytes: utf8Encode(JSON.stringify(doc)) }]);
    expect(readBackupDoc(nested)).toEqual(doc);
    expect(readBackupDoc(new Uint8Array([9, 9, 9]))).toBeNull();
  });

  test('backupFileName is dated and zip-suffixed', () => {
    expect(backupFileName(new Date(2026, 10, 3))).toBe('gymmane-backup-2026-11-03.zip');
  });
});

describe('store export → import round-trip', () => {
  test('exported backup restores the same data into a fresh store', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage());
    store.getState().setUnits('lb');
    store.getState().addMeasure('chest', 40); // 40 in → 101.6 cm
    store.getState().saveNote({ exerciseId: '', kind: 2, text: 'PR day' });

    const bytes = await store.getState().exportBackup();
    expect(bytes).not.toBeNull();

    // wipe and restore
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage());
    expect(store.getState().data!.collections.measures).toHaveLength(0);

    const ok = await store.getState().importBackup(bytes!);
    expect(ok).toBe(true);
    const data = store.getState().data!;
    expect(data.settings.units).toBe('lb');
    expect(data.collections.measures).toHaveLength(1);
    expect(data.collections.measures[0]!.value).toBeCloseTo(101.6, 3);
    expect(data.collections.notes).toHaveLength(1);
    expect(data.collections.notes[0]!.text).toBe('PR day');
  });

  test('importBackup returns false on an unreadable file', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage());
    expect(await store.getState().importBackup(new Uint8Array([1, 2, 3]))).toBe(false);
  });
});
