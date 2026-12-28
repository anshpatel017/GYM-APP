/** Set/record display formatting, ported from stats_state.dart (loggedSetLabel, recordLabel). */
import type { LoggedSet, PersonalRecord } from '../models/workout';
import { PrKind } from '../models/workout';
import { dartRound, durationLabel } from './num';
import { Units } from './units';

/** Dart loggedSetLabel: one set as "W×reps", a time, or a distance (+time). */
export function loggedSetLabel(s: LoggedSet, u: Units): string {
  const km = s.km ?? 0;
  const sec = s.sec;
  if (km > 0) return sec == null ? u.distanceLabel(km) : `${u.distanceLabel(km)} · ${durationLabel(sec)}`;
  if (sec != null && s.reps <= 0) {
    return s.weight > 0 ? `${u.weightValue(s.weight)} × ${durationLabel(sec)}` : durationLabel(sec);
  }
  return `${u.weightValue(s.weight)}×${s.reps}`;
}

/** Dart setsSummary: a row of set labels joined by " · ". */
export function setsSummary(sets: LoggedSet[], u: Units): string {
  return sets.map((s) => loggedSetLabel(s, u)).join(' · ');
}

/** Dart recordLabel. */
export function recordLabel(r: PersonalRecord, u: Units): string {
  switch (r.kind) {
    case PrKind.weight:
      return u.weightLabel(r.best);
    case PrKind.distance:
      return u.distanceLabel(r.best);
    case PrKind.time:
      return durationLabel(dartRound(r.best));
    case PrKind.reps:
      return `${dartRound(r.best)} reps`;
  }
}

/** Dart recordDetail. */
export function recordDetail(r: PersonalRecord, u: Units): string {
  return r.kind === PrKind.weight ? `Est. 1RM ${u.weightLabel(r.oneRm)}` : 'Best set';
}

// shortDate / shortDateYear now live in utils/dates.ts, where they follow the
// active locale the way Flutter's DateFormat helpers do.
export { shortDate, shortDateYear } from './dates';

/**
 * Dart titleCase: de-shout a label. A string that is already mixed case is
 * returned untouched; SHOUTED ones come back as "Shouted". Short acronyms and
 * anything with a digit are left alone.
 */
export function titleCase(s: string): string {
  if (s.length === 0 || s !== s.toUpperCase()) return s;
  if (s.length <= 4 && !s.includes(' ')) return s;
  if (/[0-9]/.test(s)) return s;
  return s[0] + s.slice(1).toLowerCase();
}

/**
 * Dart sentenceCase: like titleCase but with no exemptions — any SHOUTED
 * label comes back as "Shouted". ToolRow and the onboarding chips use this,
 * so "AGE" reads "Age" where titleCase would have left it alone.
 */
export function sentenceCase(s: string): string {
  if (s.length === 0 || s !== s.toUpperCase() || s === s.toLowerCase()) return s;
  return s[0] + s.slice(1).toLowerCase();
}
