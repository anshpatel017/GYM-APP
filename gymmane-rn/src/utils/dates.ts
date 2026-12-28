/**
 * Date (de)serialization compatible with Flutter's DateTime.
 *
 * Flutter stores LOCAL wall-clock timestamps via `DateTime.toIso8601String()`,
 * which omits any timezone/offset (e.g. "2026-10-25T14:30:00.000"). JavaScript's
 * `Date.toISOString()` instead emits UTC with a trailing "Z", which would shift
 * timestamps by the local offset and break round-trips with existing GymMane
 * backups. `toDartIso` reproduces Flutter's exact format; `parseDate` accepts
 * both Flutter-style naive strings and ISO strings with an offset.
 */
import { intlLocale } from '../i18n/intl';

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

/** Matches Dart DateTime.toIso8601String() for a local DateTime (no offset, ms precision). */
export function toDartIso(d: Date): string {
  return (
    `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`
  );
}

/**
 * Parse a stored timestamp. A Flutter-style string with no offset is read as
 * LOCAL time (as Flutter wrote it). Strings carrying 'Z' or an explicit offset
 * are parsed as-is by the JS engine.
 */
export function parseDate(s: string): Date | null {
  if (!s) return null;
  const hasZone = /[zZ]$/.test(s) || /[+-]\d\d:?\d\d$/.test(s);
  if (!hasZone) {
    const m = s.match(
      /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?)?$/,
    );
    if (m) {
      const [, y, mo, da, h, mi, se, frac] = m;
      const ms = frac ? Number(frac.slice(0, 3).padEnd(3, '0')) : 0;
      return new Date(
        Number(y),
        Number(mo) - 1,
        Number(da),
        Number(h ?? 0),
        Number(mi ?? 0),
        Number(se ?? 0),
        ms,
      );
    }
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Like Dart's DateTime.tryParse(...) ?? DateTime.now() fallback pattern. */
export function parseDateOr(s: string | undefined | null, fallback: Date): Date {
  if (s == null) return fallback;
  return parseDate(s) ?? fallback;
}

/* ---- Locale-aware date formatting ------------------------------------- *
 * Mirrors the DateFormat helpers in lib/l10n/l10n.dart. Flutter reads a
 * global intlLocale, so these do too; pass `locale` only to override it.
 * Each falls back to an English/ISO-ish form when Intl is unavailable.      */

const WEEKDAY_EN = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTH_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function cap(s: string): string {
  return s.length === 0 ? s : s[0]!.toUpperCase() + s.slice(1);
}

function fmtDate(d: Date, opts: Intl.DateTimeFormatOptions, locale?: string): string | null {
  try {
    return new Intl.DateTimeFormat(locale ?? intlLocale(), opts).format(d);
  } catch {
    return null;
  }
}

/** 1 Jan 2024 was a Monday, so weekday 1..7 maps onto DateTime.monday..sunday. */
function dayOfWeek(w: number): Date {
  return new Date(2024, 0, Math.min(7, Math.max(1, Math.trunc(w))));
}

/** Dart weekday(w): the full weekday name. */
export function weekdayName(w: number, locale?: string): string {
  const out = fmtDate(dayOfWeek(w), { weekday: 'long' }, locale);
  return cap(out ?? WEEKDAY_EN[Math.min(7, Math.max(1, Math.trunc(w)))] ?? '');
}

/** Dart weekdayShort(w). */
export function weekdayShort(w: number, locale?: string): string {
  const out = fmtDate(dayOfWeek(w), { weekday: 'short' }, locale);
  return cap(out ?? weekdayName(w, locale).slice(0, 3));
}

/** Dart weekdayInitial(w): the narrow form, e.g. "M". */
export function weekdayInitial(w: number, locale?: string): string {
  const out = fmtDate(dayOfWeek(w), { weekday: 'narrow' }, locale);
  return out ?? weekdayName(w, locale).slice(0, 1);
}

/** Dart monthShort(m), with the trailing dot some locales add removed. */
export function monthShort(m: number, locale?: string): string {
  const d = new Date(2024, Math.min(12, Math.max(1, Math.trunc(m))) - 1, 1);
  const out = fmtDate(d, { month: 'short' }, locale);
  return cap((out ?? MONTH_EN[m - 1] ?? '').replace(/\./g, ''));
}

/** Dart monthName(m). */
export function monthName(m: number, locale?: string): string {
  const d = new Date(2024, Math.min(12, Math.max(1, Math.trunc(m))) - 1, 1);
  return cap(fmtDate(d, { month: 'long' }, locale) ?? monthShort(m, locale));
}

/** Dart monthInitial(m): the narrow month form. */
export function monthInitial(m: number, locale?: string): string {
  const d = new Date(2024, Math.min(12, Math.max(1, Math.trunc(m))) - 1, 1);
  return fmtDate(d, { month: 'narrow' }, locale) ?? monthShort(m, locale).slice(0, 1);
}

/** Dart monthYear(d): "November 2026". */
export function monthYear(d: Date, locale?: string): string {
  return cap(fmtDate(d, { month: 'long', year: 'numeric' }, locale) ?? `${monthName(d.getMonth() + 1, locale)} ${d.getFullYear()}`);
}

/** Dart shortDate(d): DateFormat.MMMd — day and month, no year. */
export function shortDate(d: Date, locale?: string): string {
  return fmtDate(d, { month: 'short', day: 'numeric' }, locale) ?? `${d.getDate()} ${MONTH_EN[d.getMonth()] ?? ''}`;
}

/** Dart shortDateYear(d): DateFormat.yMMMd. */
export function shortDateYear(d: Date, locale?: string): string {
  return (
    fmtDate(d, { year: 'numeric', month: 'short', day: 'numeric' }, locale) ??
    `${d.getDate()} ${MONTH_EN[d.getMonth()] ?? ''} ${d.getFullYear()}`
  );
}

function weekdayOf(d: Date): number {
  return d.getDay() === 0 ? 7 : d.getDay();
}

/** Dart longDate(d): "Monday, Nov 12". */
export function longDate(d: Date, locale?: string): string {
  return `${weekdayName(weekdayOf(d), locale)}, ${shortDate(d, locale)}`;
}

/** Dart fullDate(d): "Monday, Nov 12, 2026". */
export function fullDate(d: Date, locale?: string): string {
  return `${weekdayName(weekdayOf(d), locale)}, ${shortDateYear(d, locale)}`;
}

/**
 * Dart `DateFormat.Hm(intlLocale)`: the 24-hour clock time, as the sticker's
 * date line uses. `hourCycle` is forced because Intl would otherwise give a
 * 12-hour time in en-US, where Flutter's Hm skeleton never does.
 */
export function hourMinute(d: Date, locale?: string): string {
  const out = fmtDate(d, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, locale);
  if (out != null) return out;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
