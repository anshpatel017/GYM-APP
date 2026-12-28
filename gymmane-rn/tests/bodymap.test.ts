import { bodySvg, muscleHitPaths } from '../src/catalog/bodySvg';
import { defaultPicksForMuscles, exercisesForMuscles } from '../src/catalog/library';
import { kExerciseById } from '../src/catalog/exercises';
import { loadGymData } from '../src/persistence/gymData';

const data = loadGymData({});

describe('body-map svg data', () => {
  test('viewbox + 14 muscle fills', () => {
    expect(bodySvg.viewW).toBe(535);
    expect(bodySvg.viewH).toBe(462);
    expect(Object.keys(bodySvg.fills)).toHaveLength(14);
    expect(bodySvg.base.length).toBeGreaterThan(0);
  });

  test('every muscle is tappable (hit region, or a fallback to its fill)', () => {
    for (const m of Object.keys(bodySvg.fills)) {
      expect(muscleHitPaths(m).length).toBeGreaterThan(0);
    }
    // lowerback has no hit key and triceps has an empty one → both fall back to the fill
    expect(muscleHitPaths('lowerback').length).toBeGreaterThan(0);
    expect(muscleHitPaths('triceps').length).toBeGreaterThan(0);
  });
});

describe('muscle → exercise selection', () => {
  test('exercisesForMuscles matches primary or secondary', () => {
    const list = exercisesForMuscles(data, ['chest']);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((e) => e.primary === 'chest' || e.secondary.includes('chest'))).toBe(true);
    expect(list.some((e) => e.id === 'EIeI8Vf')).toBe(true);
    expect(exercisesForMuscles(data, [])).toEqual([]);
  });

  test('defaultPicksForMuscles leads with one per muscle, then fills to six', () => {
    const picks = defaultPicksForMuscles(data, ['chest', 'back']);
    // Dart _defaultPicks: the chosen muscles come first, then the pool is
    // topped up to _pickTarget.
    expect(picks.length).toBe(6);
    expect(new Set(picks).size).toBe(6);
    expect(kExerciseById.get(picks[0] as string)?.primary).toBe('chest');
    expect(kExerciseById.get(picks[1] as string)?.primary).toBe('back');
    const pool = exercisesForMuscles(data, ['chest', 'back']).map((e) => e.id);
    expect(picks.every((id) => pool.includes(id))).toBe(true);
  });

  test('the picks skip exercises you switched off, and a small pool comes whole', () => {
    const off = { ...data, settings: { ...data.settings, noSuggest: ['EIeI8Vf'] } };
    expect(defaultPicksForMuscles(off, ['chest', 'back'])).not.toContain('EIeI8Vf');
    // A pool of six or fewer is returned entire, as Dart does.
    const narrow = defaultPicksForMuscles(data, ['obliques']);
    const pool = exercisesForMuscles(data, ['obliques']);
    if (pool.length <= 6) expect(narrow.length).toBe(pool.length);
  });
});
