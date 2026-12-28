import {
  FLUTTER_PREFS_KEY,
  looksWorthImporting,
  parseLegacyDoc,
  readPrefsString,
} from '../src/services/legacyPrefs';
import { loadGymData } from '../src/persistence/gymData';
import type { Json } from '../src/models/json';
import { store } from '../src/state/store';
import { MemoryBlobStorage } from '../src/platform/storage';
import { exportPlanJson, planFileName } from '../src/services/planExport';

/** What shared_preferences actually writes: entity-escaped JSON in a <string>. */
function prefsXml(json: string, key = FLUTTER_PREFS_KEY): string {
  const escaped = json
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
    <boolean name="flutter.someFlag" value="true" />
    <string name="${key}">${escaped}</string>
    <long name="flutter.counter" value="3" />
</map>`;
}

describe('reading the Flutter build’s preferences', () => {
  test('pulls the document out and unescapes it', () => {
    const doc = { onboarded: true, units: 'kg' };
    const raw = readPrefsString(prefsXml(JSON.stringify(doc)));
    expect(raw).toBe(JSON.stringify(doc));
    expect(parseLegacyDoc(prefsXml(JSON.stringify(doc)))).toEqual(doc);
  });

  test('a missing key, an empty value or junk all read as absent', () => {
    expect(readPrefsString('<map></map>')).toBeNull();
    expect(readPrefsString(prefsXml('', 'flutter.other'))).toBeNull();
    expect(parseLegacyDoc(prefsXml('not json'))).toBeNull();
    // a JSON array is not a document
    expect(parseLegacyDoc(prefsXml('[1,2,3]'))).toBeNull();
  });

  test('ampersands survive the round trip rather than double-decoding', () => {
    const doc = { routines: [{ id: 'r1', n: 'Back &amp; Bis', ex: [] }] };
    const back = parseLegacyDoc(prefsXml(JSON.stringify(doc)));
    expect((back as typeof doc).routines[0]!.n).toBe('Back &amp; Bis');
  });

  test('only a document with something in it is worth adopting', () => {
    expect(looksWorthImporting(null)).toBe(false);
    expect(looksWorthImporting({})).toBe(false);
    expect(looksWorthImporting({ sessions: [] })).toBe(false);
    expect(looksWorthImporting({ onboarded: true })).toBe(true);
    expect(looksWorthImporting({ sessions: [{ d: 'x' }] })).toBe(true);
    expect(looksWorthImporting({ routines: [{ id: 'r' }] })).toBe(true);
  });

  test('an adopted document loads through the normal reader', () => {
    const flutterDoc = {
      onboarded: true,
      units: 'lb',
      sessions: [
        {
          d: '2026-11-10T10:00:00.000',
          dur: 1800,
          ex: [{ id: 'EIeI8Vf', n: 'Barbell Bench Press', p: 'chest', s: [{ r: 8, w: 60 }] }],
        },
      ],
      routines: [{ id: 'r1', n: 'Push', ex: ['EIeI8Vf'] }],
    };
    const parsed = parseLegacyDoc(prefsXml(JSON.stringify(flutterDoc)))!;
    const data = loadGymData(parsed as Json);
    expect(data.settings.onboarded).toBe(true);
    expect(data.settings.units).toBe('lb');
    expect(data.collections.sessions).toHaveLength(1);
    expect(data.collections.routines[0]!.name).toBe('Push');
  });

  test('single-quoted name attributes are handled too', () => {
    const xml = `<map><string name='${FLUTTER_PREFS_KEY}'>{&quot;onboarded&quot;:true}</string></map>`;
    expect(parseLegacyDoc(xml)).toEqual({ onboarded: true });
  });
});

describe('adoption rule', () => {
  test('a store that already has data is never overwritten', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    const mine = JSON.stringify({ onboarded: true, units: 'kg', routines: [{ id: 'mine', n: 'Mine', ex: [] }] });
    await store.getState().init(new MemoryBlobStorage(mine));
    expect(store.getState().adoptedLegacyData).toBe(false);
    expect(store.getState().data!.collections.routines[0]!.name).toBe('Mine');
  });

  test('an empty store does not claim an adoption when there is nothing to adopt', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage());
    // the web/fallback reader returns null, so nothing is adopted
    expect(store.getState().adoptedLegacyData).toBe(false);
    expect(store.getState().data!.settings.onboarded).toBe(false);
  });
});

describe('sharing a routine out', () => {
  test('the exported plan round-trips back through the importer', async () => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const id = store.getState().createRoutine('Push A');
    store.getState().toggleRoutineExercise(id, 'EIeI8Vf');
    store.getState().toggleRoutineExercise(id, 'SpYC0Kp');
    store.getState().togglePlanDay(1, id);
    store.getState().toggleChain(id, 'EIeI8Vf');
    store.getState().setRoutineRest(id, 'EIeI8Vf', 120);

    const json = exportPlanJson(store.getState().data!, [store.getState().data!.collections.routines[0]!]);
    const doc = JSON.parse(json) as {
      gymmane: string;
      routines: Array<{ name: string; days: number[]; exercises: Array<Record<string, unknown>> }>;
    };
    expect(doc.gymmane).toBe('plan');
    expect(doc.routines[0]!.name).toBe('Push A');
    expect(doc.routines[0]!.days).toEqual([1]);
    expect(doc.routines[0]!.exercises).toHaveLength(2);
    expect(doc.routines[0]!.exercises[0]!['superset']).toBe(true);
    expect(doc.routines[0]!.exercises[0]!['rest']).toBe(120);

    // and the importer reads it back into an equivalent routine
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(new MemoryBlobStorage(JSON.stringify({ onboarded: true })));
    const res = store.getState().importPlan(json);
    expect(res.routines).toBe(1);
    const back = store.getState().data!.collections.routines[0]!;
    expect(back.name).toBe('Push A');
    expect(back.exerciseIds).toHaveLength(2);
  });

  test('the filename is slugged from the routine name', () => {
    expect(planFileName('Push A')).toBe('gymmane-push-a.json');
    expect(planFileName('  Legs & Core!  ')).toBe('gymmane-legs-core.json');
    expect(planFileName('!!!')).toBe('gymmane-plan.json');
  });
});
