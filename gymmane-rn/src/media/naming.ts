/**
 * Pure helpers from lib/services/media_store.dart, kept out of the platform
 * modules so they run under the Node test env.
 */

/** Dart MediaStore.extOf. */
export function extOf(path: string): string {
  const dot = path.lastIndexOf('.');
  if (dot < 0 || dot === path.length - 1) return 'dat';
  return path.slice(dot + 1).toLowerCase();
}

/** Dart MediaStore.videoExtensions. */
export const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'm4v', 'webm', 'mkv', '3gp', 'avi']);

/** Dart MediaStore.isVideo. */
export function isVideo(basename: string): boolean {
  return VIDEO_EXTENSIONS.has(extOf(basename));
}

let seq = 0;

/**
 * Dart _newName: '$id-${microsecondsSinceEpoch}-${_seq++}.$ext'.
 * JS has no microsecond clock, so the millisecond one is scaled to the same
 * shape; the sequence counter is what actually guarantees uniqueness within a
 * run, exactly as it does in Dart.
 */
export function newMediaName(id: string, ext: string): string {
  const micros = Date.now() * 1000;
  return `${id}-${micros}-${seq++}.${ext}`;
}

/** Test seam. */
export function resetMediaSeqForTests(): void {
  seq = 0;
}
