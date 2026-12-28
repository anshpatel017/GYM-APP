/**
 * Month-grid helpers for the journal calendar, ported from NoteCalendar in
 * lib/widgets/note_kit.dart. Kept pure so the lead-in offset and the
 * day→kinds mapping can be tested without React.
 */
import type { GymNote } from '../models';

/** Days in a month, 1-based month as Dart's DateTime(y, m + 1, 0).day gives. */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/**
 * Dart `lead`: how many blank cells sit before the 1st, honouring the
 * week-start setting. Dart weekdays run Mon=1..Sun=7.
 */
export function monthLead(year: number, month: number, weekStartDay: number): number {
  const js = new Date(year, month - 1, 1).getDay(); // Sun=0..Sat=6
  const dart = js === 0 ? 7 : js;
  return (dart - weekStartDay + 7) % 7;
}

/** The cell values for a month: null for the blanks, else the day number. */
export function monthCells(year: number, month: number, weekStartDay: number): Array<number | null> {
  const lead = monthLead(year, month, weekStartDay);
  const days = daysInMonth(year, month);
  const rows = Math.ceil((lead + days) / 7);
  return Array.from({ length: rows * 7 }, (_, i) => {
    const n = i - lead + 1;
    return n < 1 || n > days ? null : n;
  });
}

/** Dart notesOn: the notes written on one calendar day. */
export function notesOn(notes: readonly GymNote[], day: Date): GymNote[] {
  return notes.filter(
    (n) =>
      n.date.getFullYear() === day.getFullYear() &&
      n.date.getMonth() === day.getMonth() &&
      n.date.getDate() === day.getDate(),
  );
}

/** Dart noteKindsOn: the distinct kinds written on a day, in kind order. */
export function noteKindsOn(notes: readonly GymNote[], day: Date): number[] {
  const seen = new Set(notesOn(notes, day).map((n) => n.kind as number));
  return [...seen].sort((a, b) => a - b);
}

/** Dart notesInMonth: how many notes fall inside the shown month. */
export function notesInMonth(notes: readonly GymNote[], year: number, month: number): number {
  return notes.filter((n) => n.date.getFullYear() === year && n.date.getMonth() + 1 === month).length;
}
