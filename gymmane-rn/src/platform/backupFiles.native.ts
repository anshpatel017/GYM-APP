/**
 * Native backups: write the bytes to a cache file, then hand it to the system
 * share sheet — Dart's SharePlus.instance.share(ShareParams(files: [XFile(...)]))
 * — and pick a file back through the document picker, Dart's file_picker.
 *
 * Until this existed, downloadBytes/pickFileBytes returned false/null on
 * device, so Export backup, Export CSV, the Strava .fit export and Share
 * routine all showed "web only" on a phone.
 */
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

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

export function canUseFiles(): boolean {
  return true;
}

export async function downloadBytes(
  name: string,
  bytes: Uint8Array,
  mime = 'application/zip',
): Promise<boolean> {
  try {
    const dir = FileSystem.cacheDirectory;
    if (dir == null) return false;
    const uri = dir + name;
    await FileSystem.writeAsStringAsync(uri, toBase64(bytes), {
      encoding: FileSystem.EncodingType.Base64,
    });
    if (!(await Sharing.isAvailableAsync())) return false;
    // Dart passes a `subject`; expo-sharing's nearest equivalent is the
    // dialog title, which Android shows on the chooser.
    await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: name });
    return true;
  } catch {
    return false;
  }
}

export async function pickFileBytes(accept: string): Promise<Uint8Array | null> {
  try {
    // The web seam takes an <input accept> string; map the one case that
    // carries a real type and let anything else through.
    const type = accept.includes('zip') ? 'application/zip' : '*/*';
    const res = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true });
    if (res.canceled) return null;
    const uri = res.assets[0]?.uri;
    if (uri == null) return null;
    const b64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return fromBase64(b64);
  } catch {
    return null;
  }
}
