/**
 * Full-document backup as a GymMane-compatible .zip. The archive carries the
 * whole `gymmane_v1` document as `gymmane.json` (STORE method), matching
 * lib/services/backup_zip.dart, plus the photo files themselves under
 * `timeline/` and `moments/` so a restore does not lose them.
 *
 * On web there are no media files to add (there is no media store), so the
 * archive is the document alone — which still restores cleanly, since the
 * document carries the file *names*.
 */
import type { Json } from '../models/json';
import { kBackupJsonEntry } from './backupZip';
import { unzip, utf8Decode, utf8Encode, zipStore } from './zip';

/** One media file to carry in the archive, at Dart's own path. */
export type BackupMedia = { name: string; bytes: Uint8Array };

export function buildBackupBytes(doc: Json, media: readonly BackupMedia[] = []): Uint8Array {
  const text = JSON.stringify(doc, null, 2);
  // Dart writes the media first and the JSON last; order is not load-bearing,
  // but keeping it makes the two archives diff-able.
  return zipStore([
    ...media.map((m) => ({ name: m.name, bytes: m.bytes })),
    { name: kBackupJsonEntry, bytes: utf8Encode(text) },
  ]);
}

/**
 * The media entries a restore should write back, keyed by the basename the
 * document references. Dart rebuilds this by walking the same collections.
 */
export function readBackupMedia(
  bytes: Uint8Array,
  wanted: ReadonlyMap<string, string>,
): Map<string, Uint8Array> {
  const files = unzip(bytes);
  const out = new Map<string, Uint8Array>();
  for (const [basename, path] of wanted) {
    const data = files.get(path);
    if (data != null && data.length > 0) out.set(basename, data);
  }
  return out;
}

export function readBackupDoc(bytes: Uint8Array): Json | null {
  const files = unzip(bytes);
  let entry = files.get(kBackupJsonEntry) ?? null;
  if (entry == null) {
    for (const [name, data] of files) {
      if (name === kBackupJsonEntry || name.endsWith(`/${kBackupJsonEntry}`)) {
        entry = data;
        break;
      }
    }
  }
  if (entry == null) {
    // last resort: any .json entry
    for (const [name, data] of files) {
      if (name.toLowerCase().endsWith('.json')) {
        entry = data;
        break;
      }
    }
  }
  if (entry == null) return null;
  try {
    const parsed = JSON.parse(utf8Decode(entry)) as unknown;
    return parsed != null && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Json) : null;
  } catch {
    return null;
  }
}

/** Default download filename, e.g. gymmane-backup-2026-11-03.zip */
export function backupFileName(d: Date = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `gymmane-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.zip`;
}
