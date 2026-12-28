import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { saveGymData } from '../src/persistence/gymData';
import { plateStockKg, defaultBar } from '../src/stats/plateHint';

/**
 * Dart setPlaceBar / setPlatePairs / clearPlates in places_state.dart. The
 * blob already carried `b` and `p` per place and the session's plate hint
 * already read them; nothing in RN could set either.
 */
function place(): string {
  const id = store.getState().addPlace('Gym');
  store.getState().setActivePlace(id);
  return id;
}

beforeEach(() => {
  store.setState({ route: 'home', routeStack: [], data: loadGymData({}), rawDoc: {} });
});

describe('the bar', () => {
  test('is stored in kilos and clamped to Dart s 1..60', () => {
    const id = place();
    store.getState().setPlaceBar(id, 20);
    expect(store.getState().data?.collections.places[0]?.bar).toBe(20);
    store.getState().setPlaceBar(id, 400);
    expect(store.getState().data?.collections.places[0]?.bar).toBe(60);
    store.getState().setPlaceBar(id, -5);
    expect(store.getState().data?.collections.places[0]?.bar).toBe(1);
  });

  test('the session plate hint picks it up', () => {
    const id = place();
    expect(defaultBar(store.getState().data!)).toBe(20); // the kg default
    store.getState().setPlaceBar(id, 15);
    expect(defaultBar(store.getState().data!)).toBe(15);
  });
});

describe('plate pairs', () => {
  test('a count is stored and read back', () => {
    const id = place();
    store.getState().setPlatePairs(id, 20, 4);
    expect(store.getState().data?.collections.places[0]?.plates.get(20)).toBe(4);
  });

  test('zero or less removes the size rather than storing a nought', () => {
    const id = place();
    store.getState().setPlatePairs(id, 20, 4);
    store.getState().setPlatePairs(id, 20, 0);
    expect(store.getState().data?.collections.places[0]?.plates.has(20)).toBe(false);
  });

  test('a count is capped at twenty pairs', () => {
    const id = place();
    store.getState().setPlatePairs(id, 20, 99);
    expect(store.getState().data?.collections.places[0]?.plates.get(20)).toBe(20);
  });

  test('a near-identical size lands on the key already there', () => {
    const id = place();
    store.getState().setPlatePairs(id, 2.5, 2);
    // 2.5000001 is the same plate, not a second row.
    store.getState().setPlatePairs(id, 2.5000001, 3);
    const plates = store.getState().data?.collections.places[0]?.plates;
    expect(plates?.size).toBe(1);
    expect(plates?.get(2.5)).toBe(3);
  });

  test('the session plate hint picks the stock up', () => {
    const id = place();
    expect(plateStockKg(store.getState().data!)).toBeNull();
    store.getState().setPlatePairs(id, 20, 2);
    expect(plateStockKg(store.getState().data!)?.get(20)).toBe(2);
  });
});

describe('clearing', () => {
  test('drops the bar and every plate', () => {
    const id = place();
    store.getState().setPlaceBar(id, 15);
    store.getState().setPlatePairs(id, 20, 2);
    store.getState().clearPlates(id);
    const p = store.getState().data?.collections.places[0];
    expect(p?.bar).toBeNull();
    expect(p?.plates.size).toBe(0);
  });

  test('leaves the name and the gear alone', () => {
    const id = place();
    store.getState().togglePlaceEquipment(id, 'Barbell');
    store.getState().setPlatePairs(id, 20, 2);
    store.getState().clearPlates(id);
    const p = store.getState().data?.collections.places[0];
    expect(p?.name).toBe('Gym');
    expect(p?.equipment.has('Barbell')).toBe(true);
  });
});

test('the blob keeps Dart s p and b keys', () => {
  const id = place();
  store.getState().setPlaceBar(id, 20);
  store.getState().setPlatePairs(id, 20, 2);
  const doc = saveGymData({}, store.getState().data!, false);
  const saved = (doc['places'] as Array<Record<string, unknown>>)[0];
  expect(saved?.['b']).toBe(20);
  expect(saved?.['p']).toEqual({ '20': 2 });
});
