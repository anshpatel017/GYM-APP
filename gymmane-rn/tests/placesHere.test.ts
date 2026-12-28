import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { allExercises, alternativesHere, placeExerciseCount } from '../src/catalog/library';

/**
 * Dart placeExerciseCount / alternativesHere / addPresetPlace in
 * lib/state/places_state.dart. RN had the gear filter (`fitsHere`) but
 * nothing counted a place's reach, nothing offered a swap when the kit was
 * missing, and the three presets only existed inside the onboarding screen.
 */
const BENCH = 'EIeI8Vf'; // Barbell Bench Press - chest, Barbell
const PUSHUP = 'I4hDWkc'; // Push-up - chest, Bodyweight
const DB_BENCH = 'SpYC0Kp'; // Dumbbell Bench Press - chest, Dumbbell

beforeEach(() => {
  store.setState({ route: 'home', routeStack: [], data: loadGymData({}), rawDoc: {} });
});

function here(preset: string): string {
  const id = store.getState().addPresetPlace(preset, preset);
  store.getState().setActivePlace(id);
  return id;
}

describe('placeExerciseCount', () => {
  test('counts what the gear can do, and Bodyweight always counts', () => {
    const data = store.getState().data!;
    const all = allExercises(data);
    const bw = all.filter((e) => e.equipment === 'Bodyweight').length;
    const band = all.filter((e) => e.equipment === 'Band').length;

    // Dart adds Bodyweight to the set whether the place lists it or not.
    expect(placeExerciseCount(data, [])).toBe(bw);
    expect(placeExerciseCount(data, ['Band'])).toBe(bw + band);
    expect(placeExerciseCount(data, ['Band', 'Bodyweight'])).toBe(bw + band);
  });

  test('a gym reaches the whole library', () => {
    const data = store.getState().data!;
    expect(placeExerciseCount(data, store.getState().data!.collections.places[0]?.equipment ?? [])).toBe(
      allExercises(data).filter((e) => e.equipment === 'Bodyweight').length,
    );
    here('gym');
    const gym = store.getState().data!.collections.places[0]!;
    expect(placeExerciseCount(store.getState().data!, gym.equipment)).toBe(allExercises(data).length);
  });
});

describe('addPresetPlace', () => {
  test('brings the preset gear with it', () => {
    here('home');
    const place = store.getState().data!.collections.places[0]!;
    expect([...place.equipment].sort()).toEqual(['Band', 'Bodyweight', 'Dumbbell', 'Kettlebell', 'Weighted']);
  });

  test('outdoors is bodyweight and a band', () => {
    here('outdoors');
    const place = store.getState().data!.collections.places[0]!;
    expect([...place.equipment].sort()).toEqual(['Band', 'Bodyweight']);
  });

  test('an unknown preset falls back to bodyweight, and an empty name adds nothing', () => {
    const id = store.getState().addPresetPlace('spaceship', 'Orbit');
    expect([...store.getState().data!.collections.places[0]!.equipment]).toEqual(['Bodyweight']);
    expect(id).not.toBe('');
    expect(store.getState().addPresetPlace('gym', '   ')).toBe('');
    expect(store.getState().data!.collections.places).toHaveLength(1);
  });
});

describe('alternativesHere', () => {
  test('says nothing with no place set', () => {
    expect(alternativesHere(store.getState().data!, BENCH, 3)).toEqual([]);
  });

  test('says nothing about an exercise that already fits', () => {
    here('outdoors');
    expect(alternativesHere(store.getState().data!, PUSHUP, 3)).toEqual([]);
  });

  test('offers same-muscle work you can actually load here', () => {
    here('outdoors');
    const alts = alternativesHere(store.getState().data!, BENCH, 3);
    expect(alts.length).toBe(3);
    for (const a of alts) {
      expect(a.primary).toBe('chest');
      expect(a.id).not.toBe(BENCH);
      expect(['Bodyweight', 'Band']).toContain(a.equipment);
    }
  });

  test('favourites come first, then bodyweight', () => {
    here('home'); // has Dumbbell, so the dumbbell bench press fits
    const d = store.getState().data!;
    d.settings.favorites[DB_BENCH] = true;
    const alts = alternativesHere(store.getState().data!, BENCH, 3);
    expect(alts[0]?.id).toBe(DB_BENCH);
    // Dart ranks bodyweight 1 and everything else 2, so the rest of the top
    // three is bodyweight work before any other dumbbell press.
    expect(alts[1]?.equipment).toBe('Bodyweight');
    expect(alts[2]?.equipment).toBe('Bodyweight');
  });

  test('never returns more than asked', () => {
    here('outdoors');
    expect(alternativesHere(store.getState().data!, BENCH, 1)).toHaveLength(1);
    expect(alternativesHere(store.getState().data!, BENCH, 0)).toHaveLength(0);
  });

  test('an id that is not in the library is not an error', () => {
    here('outdoors');
    expect(alternativesHere(store.getState().data!, 'not-a-real-id', 3)).toEqual([]);
  });
});
