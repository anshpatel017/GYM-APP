import {
  CATALOG_LOCALES,
  hasCatalogLocale,
  localizedExerciseName,
  localizedExerciseSteps,
} from '../src/catalog/catalogI18n';
import { kExerciseById } from '../src/catalog/exercises';

const BENCH = 'EIeI8Vf'; // Barbell Bench Press
const enName = kExerciseById.get(BENCH)!.name;

describe('translated catalog (es/it/zh)', () => {
  test('only es/it/zh have a translated catalog', () => {
    expect(new Set(CATALOG_LOCALES)).toEqual(new Set(['es', 'it', 'zh']));
    expect(hasCatalogLocale('es')).toBe(true);
    expect(hasCatalogLocale('fr')).toBe(false);
    expect(hasCatalogLocale('en')).toBe(false);
  });

  test('names translate for es/it, English name is the real catalog name', () => {
    expect(enName).toBe('Barbell Bench Press');
    expect(localizedExerciseName(BENCH, 'es', enName)).toBe('Press de banca con barra');
    expect(localizedExerciseName(BENCH, 'it', enName)).toBe('Panca piana con bilanciere');
    // zh is non-empty and different from English
    const zh = localizedExerciseName(BENCH, 'zh', enName);
    expect(zh.length).toBeGreaterThan(0);
    expect(zh).not.toBe(enName);
  });

  test('English and untranslated locales keep the fallback (no output drift)', () => {
    expect(localizedExerciseName(BENCH, 'en', enName)).toBe(enName);
    expect(localizedExerciseName(BENCH, 'fr', enName)).toBe(enName);
    expect(localizedExerciseName(BENCH, 'de', enName)).toBe(enName);
  });

  test('an unknown id falls back to the given English name', () => {
    expect(localizedExerciseName('no-such-id', 'es', 'My Fallback')).toBe('My Fallback');
  });

  test('an id translated in es but not it falls back per-id to English', () => {
    const id = 'rNG1dip'; // present in es names, absent from it
    expect(localizedExerciseName(id, 'es', 'EN').length).toBeGreaterThan(0);
    expect(localizedExerciseName(id, 'es', 'EN')).not.toBe('EN');
    expect(localizedExerciseName(id, 'it', 'EN')).toBe('EN'); // per-id fallback
  });

  test('steps translate for es, fall back to English elsewhere', () => {
    const enSteps = ['Step one in English.', 'Step two.'];
    const es = localizedExerciseSteps('qaZVsGk', 'es', enSteps);
    expect(es).not.toEqual(enSteps);
    expect(es.length).toBeGreaterThan(0);
    expect(es[0]).toContain('boca arriba');
    // English / untranslated → the passed English steps unchanged
    expect(localizedExerciseSteps('qaZVsGk', 'en', enSteps)).toEqual(enSteps);
    expect(localizedExerciseSteps('qaZVsGk', 'fr', enSteps)).toEqual(enSteps);
    // unknown id → fallback
    expect(localizedExerciseSteps('no-id', 'es', enSteps)).toEqual(enSteps);
  });
});
