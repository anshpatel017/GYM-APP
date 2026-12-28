/**
 * Localized exercise names + how-to steps for the locales the Flutter app ships
 * human translations for (es/it/zh), extracted by tools/extract_catalog_i18n.py.
 * Ported from catalogName/catalogSteps in lib/l10n/l10n.dart: for an untranslated
 * locale, or an id with no translation, the English value is used — so English and
 * the 14 untranslated locales render exactly as before.
 */
import raw from './data/catalogI18n.json';

interface CatalogI18n {
  names: Record<string, Record<string, string>>;
  steps: Record<string, Record<string, string[]>>;
}
const data = raw as CatalogI18n;

/** The locales that have a translated catalog. */
export const CATALOG_LOCALES = Object.keys(data.names);

export function hasCatalogLocale(locale: string): boolean {
  return data.names[locale] != null;
}

/** Translated exercise name for `locale`, else the English `fallback`. */
export function localizedExerciseName(id: string, locale: string, fallback: string): string {
  return data.names[locale]?.[id] ?? fallback;
}

/** Translated how-to steps for `locale`, else the English `fallback`. */
export function localizedExerciseSteps(id: string, locale: string, fallback: string[]): string[] {
  return data.steps[locale]?.[id] ?? fallback;
}
