/** Web: no camera or gallery, matching what the Moments screen already says. */
export type { PhotoSource } from './imagePicker';
export {
  PHOTO_MAX_WIDTH,
  PHOTO_MAX_HEIGHT,
  PHOTO_QUALITY,
  BANNER_MAX_WIDTH,
  BANNER_MAX_HEIGHT,
  BANNER_QUALITY,
} from './imagePicker';

export async function pickPhoto(): Promise<string | null> {
  return null;
}
export async function pickPhotos(): Promise<string[]> {
  return [];
}

export function takeLastPickError(): string | null {
  return null;
}
