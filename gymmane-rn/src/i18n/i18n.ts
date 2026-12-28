/**
 * Offline i18n runtime. All 17 locales are bundled (extracted from the Flutter
 * ARB files by tools/extract_locales.py) so translations never need the network.
 * `translate` looks a key up in the active locale, falls back to English, then to
 * the key itself, and interprets ICU `{placeholders}` and `{n, plural, …}` forms.
 */
import { setIntlLocale } from './intl';
import { applyDirection } from '../platform/direction';
import ar from './locales/ar.json';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fa from './locales/fa.json';
import fr from './locales/fr.json';
import it from './locales/it.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import nl from './locales/nl.json';
import pl from './locales/pl.json';
import pt from './locales/pt.json';
import ru from './locales/ru.json';
import tr from './locales/tr.json';
import uk from './locales/uk.json';
import zh from './locales/zh.json';
import zhHant from './locales/zh_Hant.json';

type Dict = Record<string, string>;

export const LOCALES: Record<string, Dict> = {
  en,
  ar,
  de,
  es,
  fa,
  fr,
  it,
  ja,
  ko,
  nl,
  pl,
  pt,
  ru,
  tr,
  uk,
  zh,
  zh_Hant: zhHant,
};

/** Endonyms (each language's own name), for the picker. */
export const LOCALE_NAMES: Record<string, string> = {
  en: 'English',
  ar: 'العربية',
  de: 'Deutsch',
  es: 'Español',
  fa: 'فارسی',
  fr: 'Français',
  it: 'Italiano',
  ja: '日本語',
  ko: '한국어',
  nl: 'Nederlands',
  pl: 'Polski',
  pt: 'Português',
  ru: 'Русский',
  tr: 'Türkçe',
  uk: 'Українська',
  zh: '简体中文',
  zh_Hant: '繁體中文',
};

/** RTL scripts (Arabic, Persian) — consumers can mirror layout where needed. */
export const RTL_LOCALES = new Set(['ar', 'fa']);

export const LOCALE_CODES = Object.keys(LOCALES);

export function isRtl(locale: string): boolean {
  return RTL_LOCALES.has(locale);
}

let current = 'en';
export function setLocale(code: string): void {
  current = LOCALES[code] != null ? code : 'en';
  // Dart keeps one global intlLocale behind both translation and formatting.
  setIntlLocale(current);
  applyDirection(isRtl(current));
}
export function getLocale(): string {
  return current;
}

/** English plural category (used as a reasonable default across locales). */
function pluralCategory(n: number): string {
  return n === 1 ? 'one' : 'other';
}

/** Find the matching `}` for the `{` at `open` (brace-aware). */
function matchBrace(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '{') depth++;
    else if (s[i] === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Interpret ICU `{placeholders}` and `{name, plural, …}` in `msg`. */
function format(msg: string, args: Record<string, string | number>): string {
  let out = '';
  let i = 0;
  while (i < msg.length) {
    const ch = msg[i]!;
    if (ch !== '{') {
      out += ch;
      i++;
      continue;
    }
    const end = matchBrace(msg, i);
    if (end < 0) {
      out += msg.slice(i);
      break;
    }
    const inner = msg.slice(i + 1, end);
    const comma = inner.indexOf(',');
    const head = comma < 0 ? inner.trim() : inner.slice(0, comma).trim();
    const rest = comma < 0 ? '' : inner.slice(comma + 1).trim();

    if (rest.startsWith('plural') || rest.startsWith('select')) {
      const isPlural = rest.startsWith('plural');
      const body = rest.slice(rest.indexOf(',') + 1);
      const cases = parseCases(body);
      const raw = args[head];
      let chosen: string | undefined;
      if (isPlural) {
        const n = typeof raw === 'number' ? raw : parseFloat(String(raw ?? 0)) || 0;
        chosen = cases[`=${n}`] ?? cases[pluralCategory(n)] ?? cases['other'];
      } else {
        chosen = cases[String(raw)] ?? cases['other'];
      }
      out += chosen != null ? format(chosen, args) : '';
    } else {
      const v = args[head];
      out += v != null ? String(v) : '';
    }
    i = end + 1;
  }
  return out;
}

/** Parse ICU case bodies like `=0{...} =1{...} other{...}`. */
function parseCases(body: string): Record<string, string> {
  const cases: Record<string, string> = {};
  let i = 0;
  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i]!)) i++;
    let key = '';
    while (i < body.length && body[i] !== '{') {
      key += body[i];
      i++;
    }
    if (body[i] !== '{') break;
    const end = matchBrace(body, i);
    if (end < 0) break;
    cases[key.trim()] = body.slice(i + 1, end);
    i = end + 1;
  }
  return cases;
}

export function translate(locale: string, key: string, args?: Record<string, string | number>): string {
  const msg = LOCALES[locale]?.[key] ?? LOCALES['en']?.[key] ?? key;
  if (args == null || msg.indexOf('{') < 0) return msg;
  return format(msg, args);
}

/** Non-React lookup against the active locale. */
export function t(key: string, args?: Record<string, string | number>): string {
  return translate(current, key, args);
}
