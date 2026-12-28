import {
  catalogMode,
  isNoKit,
  kDotsLifts,
  kExerciseById,
  kExerciseModes,
  kExercises,
  kToolMeta,
} from '../src/catalog/exercises';
import { kOpenGymIds } from '../src/catalog/openGymIds';
import { kProgressions } from '../src/catalog/progressions';

describe('full exercise catalog', () => {
  test('448 exercises with unique ids', () => {
    expect(kExercises).toHaveLength(448);
    expect(new Set(kExercises.map((e) => e.id)).size).toBe(448);
  });

  test('a known exercise keeps its exact fields', () => {
    const bench = kExerciseById.get('EIeI8Vf');
    expect(bench?.name).toBe('Barbell Bench Press');
    expect(bench?.primary).toBe('chest');
    expect(bench?.secondary).toEqual(['triceps']);
    expect(bench?.equipment).toBe('Barbell');
    expect(bench?.steps.length).toBeGreaterThan(0);
  });

  test('DOTS lifts and every progression id resolve to real exercises', () => {
    for (const id of kDotsLifts) expect(kExerciseById.has(id)).toBe(true);
    for (const chain of kProgressions) {
      for (const id of chain) expect(kExerciseById.has(id)).toBe(true);
    }
  });

  test('modes, tools, openGym map', () => {
    expect(kExerciseModes['running']).toBe('cardio');
    expect(catalogMode('running')).toBe('cardio');
    expect(catalogMode('EIeI8Vf')).toBe(''); // no override, no inline mode
    expect(kToolMeta).toHaveLength(10);
    expect(kToolMeta.map((t) => t.id)).toContain('rm');
    expect(kOpenGymIds['0001']).toBe('TFqbd8t');
  });

  test('isNoKit flags bodyweight non-kit exercises only', () => {
    expect(isNoKit(kExerciseById.get('EIeI8Vf') as never)).toBe(false); // Barbell
    expect(kExercises.filter(isNoKit).length).toBeGreaterThan(0);
  });
});
