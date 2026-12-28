/**
 * The active locale for number and date formatting.
 *
 * Flutter keeps a global `intlLocale` that every `fmt`/`DateFormat` call reads,
 * so formatting helpers take no locale argument. The RN port mirrors that: the
 * store sets this when the language changes, and the pure helpers in
 * utils/num.ts and utils/format.ts read it. Defaulting to 'en' keeps Node tests
 * and the first frame deterministic.
 */
let active = 'en';

export function setIntlLocale(locale: string): void {
  active = locale === '' ? 'en' : locale;
  decimalSepCache.clear();
}

export function intlLocale(): string {
  return active;
}

const decimalSepCache = new Map<string, string>();

/** Dart decimalSeparator: the locale's decimal mark, cached like Flutter's map. */
export function decimalSeparator(): string {
  const hit = decimalSepCache.get(active);
  if (hit != null) return hit;
  let sep = '.';
  try {
    const parts = new Intl.NumberFormat(active).formatToParts(1.1);
    sep = parts.find((p) => p.type === 'decimal')?.value ?? '.';
  } catch {
    sep = '.';
  }
  decimalSepCache.set(active, sep);
  return sep;
}

/** Dart decimalText: swap the first '.' for the locale's separator. */
export function decimalText(s: string): string {
  const sep = decimalSeparator();
  return sep === '.' ? s : s.replace('.', sep);
}
