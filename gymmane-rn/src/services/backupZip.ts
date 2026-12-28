/**
 * Pure helpers for the ZIP backup layout, ported from lib/services/backup_zip.dart.
 *
 * The byte-level archive build/restore binds to the runtime (a zip library such
 * as fflate, media file bytes, and the state's applyBackup). Those are added
 * with the storage layer. The slug/naming/layout logic below is format-defining
 * for backup compatibility, so it is ported and tested now.
 */
export const kBackupJsonEntry = 'gymmane.json';
export const BACKUP_DIRS = {
  images: 'media/images',
  videos: 'media/videos',
  notes: 'media/notes',
  timeline: 'timeline',
  moments: 'moments',
  alarm: 'alarm',
} as const;

export function looksLikeZip(b: ArrayLike<number>): boolean {
  return (
    b.length > 4 &&
    b[0] === 0x50 &&
    b[1] === 0x4b &&
    (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07)
  );
}

const FOLD: Record<string, string> = {
  á: 'a', à: 'a', ä: 'a', â: 'a', ã: 'a', å: 'a',
  é: 'e', è: 'e', ë: 'e', ê: 'e',
  í: 'i', ì: 'i', ï: 'i', î: 'i',
  ó: 'o', ò: 'o', ö: 'o', ô: 'o', õ: 'o',
  ú: 'u', ù: 'u', ü: 'u', û: 'u',
  ñ: 'n', ç: 'c', ß: 'ss',
};

/** Dart slugify: lowercase, fold accents, non-[a-z0-9] → '-', collapse, trim. */
export function slugify(name: string): string {
  let buffer = '';
  for (const ch of name.toLowerCase()) {
    const folded = FOLD[ch] ?? ch;
    buffer += /^[a-z0-9]+$/.test(folded) ? folded : '-';
  }
  return buffer.replace(/-+/g, '-').replace(/^-|-$/g, '');
}

/** Dart _uniqueName: base.ext, then base-2.ext, base-3.ext … against a used set. */
export function uniqueName(used: Set<string>, slug: string, ext: string): string {
  const base = slug.length === 0 ? 'exercise' : slug;
  let name = `${base}.${ext}`;
  let n = 2;
  while (used.has(name)) {
    name = `${base}-${n}.${ext}`;
    n++;
  }
  used.add(name);
  return name;
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Dart _day: yyyy-MM-dd (local). */
export function dayStamp(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Dart _noteSlug: day, plus up to 28 slug chars of the note title. */
export function noteSlug(date: Date, title: string): string {
  const day = dayStamp(date);
  const slug = slugify(title);
  const short = slug.length <= 28 ? slug : slug.substring(0, 28);
  return short.length === 0 ? day : `${day}-${short}`;
}

/**
 * Dart's media paths inside the archive, as pure functions so the layout is
 * testable without a file system.
 *
 * Flutter:
 *   timeline/<yyyy-MM-dd>/<pose>.<ext>
 *   moments/<yyyy-MM-dd>-<n>.<ext>        (n counts from 1 across all moments)
 */
export function timelineEntryPath(date: Date, pose: string, file: string): string {
  return `${BACKUP_DIRS.timeline}/${dayStamp(date)}/${pose}.${extOfName(file)}`;
}

export function momentEntryPath(date: Date, index: number, file: string): string {
  return `${BACKUP_DIRS.moments}/${dayStamp(date)}-${index}.${extOfName(file)}`;
}

/** Dart MediaStore.extOf, duplicated here so this module stays dependency-free. */
export function extOfName(path: string): string {
  const dot = path.lastIndexOf('.');
  if (dot < 0 || dot === path.length - 1) return 'dat';
  return path.slice(dot + 1).toLowerCase();
}

/**
 * Every photo the archive should carry, as basename -> archive path.
 *
 * Dart walks `timelineAsc` then `moments`, skipping a file it has already
 * written, and numbers the moments from 1 in that order. Kept pure so the
 * layout can be tested without a file system.
 */
export function backupMediaPaths(args: {
  /** Progress entries, oldest first (Dart's timelineAsc). */
  shots: readonly { date: Date; shots: Readonly<Record<string, string>> }[];
  moments: readonly { date: Date; file: string }[];
  /** The poses to walk, in Dart's order. */
  poses: readonly string[];
}): Map<string, string> {
  const out = new Map<string, string>();
  for (const entry of args.shots) {
    for (const pose of args.poses) {
      const file = entry.shots[pose];
      if (file == null || file.length === 0 || out.has(file)) continue;
      out.set(file, timelineEntryPath(entry.date, pose, file));
    }
  }
  let n = 0;
  for (const m of args.moments) {
    if (m.file.length === 0 || out.has(m.file)) continue;
    n++;
    out.set(m.file, momentEntryPath(m.date, n, m.file));
  }
  return out;
}
