/**
 * Web: no photo store. Dart's MediaStore is file-system backed and the web
 * build keeps existing entries and their stats without the images, which is
 * what the Moments screen already tells the user.
 */
export async function initMediaStore(): Promise<void> {}
export function mediaStoreReady(): boolean {
  return false;
}
export function mediaPathFor(_basename: string): string | null {
  return null;
}
export async function importMedia(_id: string, _srcUri: string): Promise<string | null> {
  return null;
}
export async function deleteMedia(_basename: string): Promise<void> {}
export async function clearAllMedia(): Promise<void> {}
export async function readMediaBytes(_basename: string): Promise<Uint8Array | null> {
  return null;
}
export async function writeMediaBytes(_basename: string, _bytes: Uint8Array): Promise<boolean> {
  return false;
}

/** Web: the picker hands back a blob/data URL, which fetch can read. */
export async function readUriBase64(uri: string): Promise<string | null> {
  try {
    const res = await fetch(uri);
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const r = new FileReader();
      r.onloadend = () => {
        const out = typeof r.result === 'string' ? r.result : '';
        const comma = out.indexOf(',');
        resolve(comma < 0 ? null : out.slice(comma + 1));
      };
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
