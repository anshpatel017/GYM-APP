/**
 * Platform-neutral contract for taking or choosing a photo.
 * imagePicker.native.ts holds the implementation.
 */
export type PhotoSource = 'camera' | 'library';

/** Dart ImagePicker sizes: progress photos are 1440x1920 at quality 88. */
export const PHOTO_MAX_WIDTH = 1440;
export const PHOTO_MAX_HEIGHT = 1920;
export const PHOTO_QUALITY = 88;

/** Dart profile photo: 512x512 at quality 80 — much smaller than a progress
 *  shot, because it is base64'd straight into the saved document. */
export const AVATAR_MAX_WIDTH = 512;
export const AVATAR_MAX_HEIGHT = 512;
export const AVATAR_QUALITY = 80;

/** Dart profile banner: 1600x900 at quality 82. */
export const BANNER_MAX_WIDTH = 1600;
export const BANNER_MAX_HEIGHT = 900;
export const BANNER_QUALITY = 82;

export async function pickPhoto(
  _source: PhotoSource,
  _opts?: { quality?: number; maxWidth?: number; maxHeight?: number },
): Promise<string | null> {
  return null;
}

export async function pickPhotos(_opts?: { quality?: number }): Promise<string[]> {
  return [];
}

export function takeLastPickError(): string | null {
  return null;
}
