import { BodyMeasure } from '../src/models/measure';
import {
  MEASURE_LABELS,
  Measures,
  latestMeasure,
  measureHistory,
  trackedMeasures,
} from '../src/utils/measures';
import { store } from '../src/state/store';
import { MemoryBlobStorage } from '../src/platform/storage';

const d = (iso: string): Date => new Date(iso);

describe('Measures conversions', () => {
  const cm = new Measures({ units: 'kg' }); // metric → centimetres
  const inch = new Measures({ units: 'lb' }); // imperial → inches

  test('isInches / lengthUnit follow the weight unit', () => {
    expect(cm.isInches).toBe(false);
    expect(cm.lengthUnit).toBe('cm');
    expect(inch.isInches).toBe(true);
    expect(inch.lengthUnit).toBe('in');
  });

  test('metric passes raw centimetres straight through', () => {
    expect(cm.toDisplayMeasure('chest', 100)).toBe(100);
    expect(cm.fromDisplayMeasure('chest', 100)).toBe(100);
  });

  test('imperial converts cm ↔ in with 2.54', () => {
    expect(inch.toDisplayMeasure('chest', 101.6)).toBeCloseTo(40, 6);
    expect(inch.fromDisplayMeasure('chest', 40)).toBeCloseTo(101.6, 6);
  });

  test('bodyfat is a percent — never length-converted, in either unit', () => {
    expect(cm.isPercent('bodyfat')).toBe(true);
    expect(inch.isPercent('bodyfat')).toBe(true);
    expect(inch.toDisplayMeasure('bodyfat', 18)).toBe(18);
    expect(inch.fromDisplayMeasure('bodyfat', 18)).toBe(18);
    expect(cm.measureUnit('bodyfat')).toBe('%');
    expect(inch.measureUnit('bodyfat')).toBe('%');
  });

  test('unit / value / label formatting', () => {
    expect(cm.measureUnit('chest')).toBe('cm');
    expect(inch.measureUnit('chest')).toBe('in');
    expect(cm.measureValue('chest', 100)).toBe('100');
    expect(inch.measureValue('chest', 101.6)).toBe('40');
    expect(cm.measureLabel('chest', 100)).toBe('100 cm');
    expect(inch.measureLabel('bodyfat', 18)).toBe('18 %');
  });
});

describe('Measures history selectors', () => {
  const ms = [
    new BodyMeasure(d('2026-01-01'), 'chest', 100),
    new BodyMeasure(d('2026-02-01'), 'chest', 102),
    new BodyMeasure(d('2026-03-01'), 'chest', 101),
    new BodyMeasure(d('2026-01-15'), 'waist', 84),
  ];

  test('measureHistory is newest-first, filtered by key', () => {
    expect(measureHistory(ms, 'chest').map((m) => m.value)).toEqual([101, 102, 100]);
    expect(measureHistory(ms, 'arm')).toEqual([]);
  });

  test('latestMeasure / trackedMeasures', () => {
    expect(latestMeasure(ms, 'chest')?.value).toBe(101);
    expect(latestMeasure(ms, 'arm')).toBeNull();
    // keeps kMeasureKeys order: chest before waist
    expect(trackedMeasures(ms)).toEqual(['chest', 'waist']);
  });

  test('series is oldest→newest in display units', () => {
    expect(new Measures({ units: 'kg' }).series(ms, 'chest')).toEqual([100, 102, 101]);
    const inch = new Measures({ units: 'lb' });
    const s = inch.series(ms, 'chest');
    expect(s[0]).toBeCloseTo(100 / 2.54, 4);
    expect(s[2]).toBeCloseTo(101 / 2.54, 4);
  });

  test('change is latest minus previous, in display units, rounded', () => {
    // newest 101, previous 102 → -1 cm
    expect(new Measures({ units: 'kg' }).change(ms, 'chest')).toBe(-1);
    // single reading → null
    expect(new Measures({ units: 'kg' }).change(ms, 'waist')).toBeNull();
    expect(new Measures({ units: 'kg' }).change(ms, 'arm')).toBeNull();
  });
});

describe('MEASURE_LABELS', () => {
  test('every tracked key has a human label', () => {
    for (const k of ['neck', 'shoulders', 'chest', 'arm', 'forearm', 'waist', 'hips', 'thigh', 'calf', 'bodyfat']) {
      expect(MEASURE_LABELS[k]).toBeTruthy();
    }
  });
});

describe('store measure mutations', () => {
  beforeEach(() => {
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
  });

  test('goMeasures pushes the measures route', async () => {
    await store.getState().init(new MemoryBlobStorage());
    store.getState().goMeasures();
    expect(store.getState().route).toBe('measures');
    expect(store.getState().routeStack).toEqual(['home']);
  });

  test('addMeasure stores raw cm from the displayed value', async () => {
    await store.getState().init(new MemoryBlobStorage());
    store.getState().addMeasure('chest', 100); // metric default → raw 100
    const list = store.getState().data!.collections.measures;
    expect(list).toHaveLength(1);
    expect(list[0]!.key).toBe('chest');
    expect(list[0]!.value).toBe(100);
  });

  test('a second reading the same day replaces the first for that key', async () => {
    await store.getState().init(new MemoryBlobStorage());
    store.getState().addMeasure('chest', 100);
    store.getState().addMeasure('chest', 105);
    store.getState().addMeasure('waist', 84);
    const list = store.getState().data!.collections.measures;
    expect(list.filter((m) => m.key === 'chest')).toHaveLength(1);
    expect(latestMeasure(list, 'chest')!.value).toBe(105);
    expect(latestMeasure(list, 'waist')!.value).toBe(84);
  });

  test('imperial input is converted to cm before storing', async () => {
    const blob = new MemoryBlobStorage(JSON.stringify({ units: 'lb' }));
    await store.getState().init(blob);
    store.getState().addMeasure('chest', 40); // 40 in → 101.6 cm, round1
    const list = store.getState().data!.collections.measures;
    expect(list[0]!.value).toBeCloseTo(101.6, 3);
  });

  test('bad key, non-positive value, and null data are ignored', async () => {
    await store.getState().init(new MemoryBlobStorage());
    store.getState().addMeasure('not-a-key', 50);
    store.getState().addMeasure('chest', 0);
    store.getState().addMeasure('chest', -5);
    expect(store.getState().data!.collections.measures).toHaveLength(0);
  });

  test('deleteMeasure removes exactly the given entry', async () => {
    await store.getState().init(new MemoryBlobStorage());
    store.getState().addMeasure('chest', 100);
    store.getState().addMeasure('waist', 84);
    const target = store.getState().data!.collections.measures.find((m) => m.key === 'chest')!;
    store.getState().deleteMeasure(target);
    const list = store.getState().data!.collections.measures;
    expect(list).toHaveLength(1);
    expect(list[0]!.key).toBe('waist');
  });

  test('a measure round-trips through save/load', async () => {
    const blob = new MemoryBlobStorage();
    await store.getState().init(blob);
    store.getState().addMeasure('chest', 100);
    await store.getState().persistNow();
    // reload into a fresh init from the same blob
    store.setState({ route: 'home', routeStack: [], data: null, rawDoc: {} });
    await store.getState().init(blob);
    const list = store.getState().data!.collections.measures;
    expect(list).toHaveLength(1);
    expect(list[0]!.key).toBe('chest');
    expect(list[0]!.value).toBe(100);
  });
});
