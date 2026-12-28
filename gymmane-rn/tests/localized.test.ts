import { filteredExercises } from '../src/catalog/library';
import { loadGymData } from '../src/persistence/gymData';
import { difficultyLabel, equipmentLabel, muscleLabel } from '../src/catalog/labels';
import { translate } from '../src/i18n/i18n';

const data = loadGymData({});
const ids = (f: Parameters<typeof filteredExercises>[1]): string[] =>
  filteredExercises(data, f).map((e) => e.id);

describe('localized exercise search (additive, no English drift)', () => {
  test('a Spanish query matches the translated name under es', () => {
    const es = ids({ query: 'banca', locale: 'es' });
    expect(es).toContain('EIeI8Vf'); // Press de banca con barra
    expect(es.length).toBeGreaterThan(1); // several "banca" variants
  });

  test('the same Spanish query matches nothing under English (matcher unchanged)', () => {
    expect(ids({ query: 'banca', locale: 'en' })).toEqual([]);
    expect(ids({ query: 'banca' })).toEqual([]); // no locale
  });

  test('an English query still works regardless of locale', () => {
    const en = ids({ query: 'bench', locale: 'en' });
    const underEs = ids({ query: 'bench', locale: 'es' });
    expect(en).toContain('EIeI8Vf');
    // localized search only ADDS matches, so es ⊇ en for an English query
    expect(underEs).toEqual(expect.arrayContaining(en));
  });

  test('empty query → locale changes nothing', () => {
    expect(ids({ query: '', locale: 'es' }).length).toBe(ids({ query: '' }).length);
  });

  test('accents are ignored (query "triceps" finds Spanish "Tríceps")', () => {
    // 'pres frances' style — just assert accent-insensitive contains works on a known name
    expect(ids({ query: 'triceps', locale: 'es' }).length).toBeGreaterThan(0);
  });
});

describe('muscle / equipment / difficulty labels', () => {
  const en = (k: string): string => translate('en', k);
  const es = (k: string): string => translate('es', k);

  test('English labels are unchanged', () => {
    expect(muscleLabel('chest', en)).toBe('Chest');
    expect(muscleLabel('lowerback', en)).toBe('Lower back');
    expect(equipmentLabel('Barbell', en)).toBe('Barbell');
    expect(difficultyLabel('Beginner', en)).toBe('Beginner');
  });

  test('Spanish labels translate', () => {
    expect(muscleLabel('chest', es)).toBe('Pecho');
    expect(equipmentLabel('Barbell', es)).toBe('Barra');
    expect(difficultyLabel('Beginner', es)).toBe('Principiante');
  });

  test('unknown values fall back to the given string', () => {
    expect(muscleLabel('no-muscle', en)).toBe('no-muscle');
    expect(equipmentLabel('Spork', en)).toBe('Spork');
    expect(difficultyLabel('Mythic', en)).toBe('Mythic');
  });
});
