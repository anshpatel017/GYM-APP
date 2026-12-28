/**
 * Reading the Flutter build's saved data.
 *
 * GymMane (Flutter) keeps its whole document in SharedPreferences under
 * `gymmane_v1`. On Android the shared_preferences plugin writes
 * `shared_prefs/FlutterSharedPreferences.xml` and prefixes every key with
 * `flutter.`, so the entry is:
 *
 *     <string name="flutter.gymmane_v1">{&quot;sessions&quot;:[...]}</string>
 *
 * Because the RN build ships under the same package id, that file is still in
 * the app's own data directory after an in-place replacement. This module does
 * the parsing; platform/legacyImport reads the file.
 */

/** The SharedPreferences file the Flutter plugin writes. */
export const FLUTTER_PREFS_FILE = 'shared_prefs/FlutterSharedPreferences.xml';

/** Dart Store._key, with the plugin's prefix. */
export const FLUTTER_PREFS_KEY = 'flutter.gymmane_v1';

/** XML entities the Android preferences writer emits. */
function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number.parseInt(d, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) => String.fromCodePoint(Number.parseInt(h, 16)))
    // &amp; must come last, or "&amp;lt;" would double-decode
    .replace(/&amp;/g, '&');
}

/**
 * Pull one `<string name="…">` value out of a SharedPreferences XML file.
 * Returns null when the key is absent or the file is not what we expect.
 */
export function readPrefsString(xml: string, key = FLUTTER_PREFS_KEY): string | null {
  // the name attribute may use single or double quotes
  const pattern = new RegExp(
    `<string\\s+name=(?:"${escapeRe(key)}"|'${escapeRe(key)}')\\s*>([\\s\\S]*?)</string>`,
  );
  const m = pattern.exec(xml);
  if (m == null) return null;
  const raw = m[1];
  if (raw == null) return null;
  const text = decodeEntities(raw);
  return text.trim() === '' ? null : text;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The Flutter document, if this XML holds a usable one. Anything that is not
 * a JSON object is treated as absent rather than imported as junk.
 */
export function parseLegacyDoc(xml: string): Record<string, unknown> | null {
  const raw = readPrefsString(xml);
  if (raw == null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed == null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Worth adopting only if it actually carries something. */
export function looksWorthImporting(doc: Record<string, unknown> | null): boolean {
  if (doc == null) return false;
  const sessions = doc['sessions'];
  const routines = doc['routines'];
  const onboarded = doc['onboarded'];
  return (
    (Array.isArray(sessions) && sessions.length > 0) ||
    (Array.isArray(routines) && routines.length > 0) ||
    onboarded === true
  );
}
