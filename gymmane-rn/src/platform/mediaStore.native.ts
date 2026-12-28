/**
 * Native photo store, ported from lib/services/media_store.dart.
 *
 * Dart keeps images in <documents>/exercise_media and stores only the
 * basename in the JSON blob, so a backup stays small and the picker's
 * temporary URIs never leak into saved state. Same here: the picker hands back
 * a cache URI that Android may reclaim, so it is copied in before being
 * recorded.
 */
import * as FileSystem from 'expo-file-system';

import { extOf, newMediaName } from '../media/naming';

/** Dart: '${docs.path}/exercise_media'. */
const DIR_NAME = 'exercise_media';

let dir: string | null = null;

export async function initMediaStore(): Promise<void> {
  try {
    const docs = FileSystem.documentDirectory;
    if (docs == null) return;
    const path = docs + DIR_NAME;
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) await FileSystem.makeDirectoryAsync(path, { intermediates: true });
    dir = path;
  } catch {
    // Dart swallows and leaves _dir null; the screens cope with no store.
    dir = null;
  }
}

export function mediaStoreReady(): boolean {
  return dir != null;
}

export function mediaPathFor(basename: string): string | null {
  if (dir == null || basename === '') return null;
  return `${dir}/${basename}`;
}

export async function importMedia(id: string, srcUri: string): Promise<string | null> {
  if (dir == null) return null;
  try {
    const base = newMediaName(id, extOf(srcUri));
    await FileSystem.copyAsync({ from: srcUri, to: `${dir}/${base}` });
    return base;
  } catch {
    return null;
  }
}

export async function deleteMedia(basename: string): Promise<void> {
  if (dir == null || basename === '') return;
  try {
    await FileSystem.deleteAsync(`${dir}/${basename}`, { idempotent: true });
  } catch {
    // ignored, as in Dart
  }
}

export async function clearAllMedia(): Promise<void> {
  if (dir == null) return;
  try {
    for (const name of await FileSystem.readDirectoryAsync(dir)) {
      await FileSystem.deleteAsync(`${dir}/${name}`, { idempotent: true });
    }
  } catch {
    // ignored, as in Dart
  }
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    out += B64[a >> 2];
    out += B64[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '=';
    out += i + 2 < bytes.length ? B64[c & 63] : '=';
  }
  return out;
}

function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array((clean.length * 3) >> 2);
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i]!);
    const b = B64.indexOf(clean[i + 1] ?? 'A');
    const c = B64.indexOf(clean[i + 2] ?? 'A');
    const d = B64.indexOf(clean[i + 3] ?? 'A');
    if (o < out.length) out[o++] = (a << 2) | (b >> 4);
    if (o < out.length) out[o++] = ((b & 15) << 4) | (c >> 2);
    if (o < out.length) out[o++] = ((c & 3) << 6) | d;
  }
  return out;
}

/** Dart MediaStore.readBytes. */
export async function readMediaBytes(basename: string): Promise<Uint8Array | null> {
  const uri = mediaPathFor(basename);
  if (uri == null) return null;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return null;
    const b64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return fromBase64(b64);
  } catch {
    return null;
  }
}

/**
 * Dart MediaStore.saveBytes, but keeping the basename the backup recorded so
 * the JSON's references still resolve after a restore.
 */
export async function writeMediaBytes(basename: string, bytes: Uint8Array): Promise<boolean> {
  const uri = mediaPathFor(basename);
  if (uri == null) return false;
  try {
    await FileSystem.writeAsStringAsync(uri, toBase64(bytes), {
      encoding: FileSystem.EncodingType.Base64,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Read any file the picker handed back as base64. Dart base64s the profile
 * photo and banner straight onto the profile, so unlike a progress shot they
 * never enter the media store at all.
 */
export async function readUriBase64(uri: string): Promise<string | null> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return null;
    return await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } catch {
    return null;
  }
}
