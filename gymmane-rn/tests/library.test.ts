import { allExercises, filteredExercises, kindOf } from '../src/catalog/library';
import { exerciseSearch } from '../src/services/exerciseMatch';
import { kExerciseById, kStretchIds, catalogMode } from '../src/catalog/exercises';
import { loadGymData } from '../src/persistence/gymData';
import type { Json } from '../src/models/json';

const data = loadGymData({});
const bench = kExerciseById.get('EIeI8Vf')!;

describe('library catalog', () => {
  test('allExercises is the full catalog (plus custom)', () => {
    expect(allExercises(data)).toHaveLength(448);
    const withCustom = loadGymData({
      custom: [{ id: 'c1', n: 'My Lift', p: 'biceps', e: 'Dumbbell', d: 'Beginner' }],
    } as Json);
    expect(allExercises(withCustom)).toHaveLength(449);
  });

  test('no filters → whole catalog grouped by muscle (chest first)', () => {
    const list = filteredExercises(data, {});
    expect(list).toHaveLength(448);
    expect(list[0]?.primary).toBe('chest');
    expect(list[0]?.id).toBe('EIeI8Vf');
  });
});

describe('filters', () => {
  test('search uses the matcher', () => {
    const list = filteredExercises(data, { query: 'bench press' });
    expect(list.length).toBeGreaterThan(0);
    expect(list.some((e) => e.id === 'EIeI8Vf')).toBe(true);
    const search = exerciseSearch('bench press');
    expect(list.every((e) => search(e))).toBe(true);
  });

  test('muscle filter matches primary or secondary, primary first', () => {
    const list = filteredExercises(data, { muscle: 'chest' });
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((e) => e.primary === 'chest' || e.secondary.includes('chest'))).toBe(true);
    expect(list[0]?.primary).toBe('chest');
  });

  test('equipment and difficulty filters', () => {
    expect(filteredExercises(data, { equipment: 'Barbell' }).every((e) => e.equipment === 'Barbell')).toBe(true);
    expect(filteredExercises(data, { difficulty: 'Beginner' }).every((e) => e.difficulty === 'Beginner')).toBe(true);
  });

  test('combined filters', () => {
    const list = filteredExercises(data, { muscle: 'chest', equipment: 'Barbell' });
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((e) => e.equipment === 'Barbell' && (e.primary === 'chest' || e.secondary.includes('chest')))).toBe(true);
  });

  test('favourites and archived toggles', () => {
    const d = loadGymData({ favorites: { EIeI8Vf: true }, archived: ['SpYC0Kp'] } as Json);
    const favs = filteredExercises(d, { favouritesOnly: true });
    expect(favs.map((e) => e.id)).toEqual(['EIeI8Vf']);
    // archivedOnly false (default) excludes the archived one
    expect(filteredExercises(d, {}).some((e) => e.id === 'SpYC0Kp')).toBe(false);
    expect(filteredExercises(d, { archivedOnly: true }).map((e) => e.id)).toEqual(['SpYC0Kp']);
  });
});

describe('kindOf + exerciseSearch', () => {
  test('kindOf classifies', () => {
    expect(kindOf(bench)).toBe('strength');
    const stretch = [...kExerciseById.values()].find((e) => kStretchIds.has(e.id));
    if (stretch) expect(kindOf(stretch)).toBe('stretch');
    const cardio = [...kExerciseById.values()].find((e) => catalogMode(e.id) === 'cardio');
    if (cardio) expect(kindOf(cardio)).toBe('cardio');
  });

  test('exerciseSearch predicate', () => {
    expect(exerciseSearch('bench')(bench)).toBe(true);
    expect(exerciseSearch('zzzqqq')(bench)).toBe(false);
    expect(exerciseSearch('')(bench)).toBe(true);
  });
});
