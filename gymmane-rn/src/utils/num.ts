/**
 * Numeric helpers ported 1:1 from the Flutter source (lib/state/fit_core.dart).
 *
 * Dart's `num.round()` rounds half AWAY FROM ZERO, whereas JavaScript's
 * `Math.round` rounds half toward +Infinity. They differ only for negative
 * half-values (e.g. -2.5 → Dart -3, JS -2). GymMane's values are mostly
 * positive, but we keep an exact port to avoid silent drift.
 */

import { decimalText } from '../i18n/intl';
export function dartRound(x: number): number {
  return x < 0 ? -Math.round(-x) : Math.round(x);
}

/** Dart: (n * 10).round() / 10 */
export function round1(n: number): number {
  return dartRound(n * 10) / 10;
}

/** Dart: (n * 1000).round() / 1000 */
export function round3(n: number): number {
  return dartRound(n * 1000) / 1000;
}

/** Dart: (n / step).round() * step */
export function roundTo(n: number, step: number): number {
  return dartRound(n / step) * step;
}

/**
 * Dart: fmt(num n) => n == n.round() ? n.round().toString() : n.toString();
 * Locale decimal-separator substitution lives in the i18n layer, not here.
 */
export function fmt(n: number): string {
  // Dart fmt(): whole numbers plain, decimals through the locale's separator.
  return n === dartRound(n) ? String(dartRound(n)) : decimalText(String(n));
}

/** Dart: durationLabel(int sec) in lib/state/fit_core.dart */
export function durationLabel(sec: number): string {
  const s = sec < 0 ? 0 : Math.trunc(sec);
  const h = Math.trunc(s / 3600);
  const m = Math.trunc((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

export function clampNum(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

/** Dart DateTime day key: a date at midnight local time. */
export function dayKey(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Dart: shiftDays(d, n) => DateTime(d.year, d.month, d.day + n) */
export function shiftDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** Dart: daysBetween uses UTC midnights to avoid DST drift. */
export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86400000);
}
