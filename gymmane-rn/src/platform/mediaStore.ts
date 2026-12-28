/**
 * Platform-neutral contract for the app's own photo store, ported from
 * lib/services/media_store.dart: images are copied into a private directory
 * and referenced everywhere by basename, never by the picker's URI.
 *
 * mediaStore.native.ts holds the implementation.
 */
export async function initMediaStore(): Promise<void> {}

export function mediaStoreReady(): boolean {
  return false;
}

/** Dart MediaStore.pathFor — a URI the <Image> tag can load. */
export function mediaPathFor(_basename: string): string | null {
  return null;
}

/** Dart MediaStore.importFor: copy a picked file in, return its basename. */
export async function importMedia(_id: string, _srcUri: string): Promise<string | null> {
  return null;
}

/** Dart MediaStore.delete. */
export async function deleteMedia(_basename: string): Promise<void> {}

/** Dart MediaStore.clearAll. */
export async function clearAllMedia(): Promise<void> {}

/** Dart MediaStore.readBytes, for putting a photo into the backup ZIP. */
export async function readMediaBytes(_basename: string): Promise<Uint8Array | null> {
  return null;
}

/** Dart MediaStore.saveBytes, for restoring one out of a backup ZIP. */
export async function writeMediaBytes(
  _basename: string,
  _bytes: Uint8Array,
): Promise<boolean> {
  return false;
}

/**
 * Read any file the picker handed back as base64. The profile photo and
 * banner are stored inline in the saved document (Dart base64s them onto
 * `profile.photo` / `profile.banner`), not in the media store, so they never
 * go through importMedia.
 */
export async function readUriBase64(_uri: string): Promise<string | null> {
  return null;
}
