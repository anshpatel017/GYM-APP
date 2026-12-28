/**
 * Native: take or choose a photo, ported from Dart's
 * ImagePicker().pickImage(source:, maxWidth:, maxHeight:, imageQuality:) and
 * pickMultiImage, with the sizes Dart asks for in each place.
 *
 * Note on permissions: Flutter's image_picker declares neither CAMERA nor any
 * READ_MEDIA_* permission, because the system camera and photo picker need
 * none from the calling app. expo-image-picker does declare CAMERA, so the
 * camera path asks for it; the library path goes through the system picker and
 * does not. See docs/PARITY_TASKS.md F6.
 */
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';

import { fitWithin } from '../media/fit';

import {
  PHOTO_MAX_HEIGHT,
  PHOTO_MAX_WIDTH,
  PHOTO_QUALITY,
  type PhotoSource,
} from './imagePicker';

export type { PhotoSource } from './imagePicker';

let lastPickError: string | null = null;
export {
  PHOTO_MAX_WIDTH,
  PHOTO_MAX_HEIGHT,
  PHOTO_QUALITY,
  BANNER_MAX_WIDTH,
  BANNER_MAX_HEIGHT,
  BANNER_QUALITY,
} from './imagePicker';

/** expo takes quality as 0..1; Dart's imageQuality is 0..100. */
const q = (quality: number): number => Math.min(1, Math.max(0, quality / 100));

/**
 * expo-image-picker has no maxWidth/maxHeight, so Dart's downscale is applied
 * afterwards. It matters: these photos are copied into the app's own store and
 * go into the backup ZIP, and Dart caps them for exactly that reason.
 */
async function shrink(
  asset: { uri: string; width?: number; height?: number },
  maxWidth: number,
  maxHeight: number,
  quality: number,
): Promise<string> {
  try {
    const w = asset.width ?? 0;
    const h = asset.height ?? 0;
    if (w <= 0 || h <= 0) return asset.uri;
    const target = fitWithin(w, h, maxWidth, maxHeight);
    if (target.width === w && target.height === h) return asset.uri;
    const out = await ImageManipulator.manipulateAsync(
      asset.uri,
      [{ resize: { width: target.width, height: target.height } }],
      { compress: quality, format: ImageManipulator.SaveFormat.JPEG },
    );
    return out.uri;
  } catch {
    // A photo at full size is better than no photo.
    return asset.uri;
  }
}

export async function pickPhoto(
  source: PhotoSource,
  opts?: { quality?: number; maxWidth?: number; maxHeight?: number },
): Promise<string | null> {
  try {
    const quality = q(opts?.quality ?? PHOTO_QUALITY);
    const maxWidth = opts?.maxWidth ?? PHOTO_MAX_WIDTH;
    const maxHeight = opts?.maxHeight ?? PHOTO_MAX_HEIGHT;
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return null;
      const res = await ImagePicker.launchCameraAsync({ quality });
      const shot = res.canceled ? null : res.assets[0];
      return shot == null ? null : await shrink(shot, maxWidth, maxHeight, quality);
    }
    // The system photo picker: no gallery permission needed.
    const res = await ImagePicker.launchImageLibraryAsync({
      quality,
      mediaTypes: ['images'],
    });
    const shot = res.canceled ? null : res.assets[0];
    return shot == null ? null : await shrink(shot, maxWidth, maxHeight, quality);
  } catch (e) {
    // Dart wraps this in try/catch and stops, but it debugPrints the reason;
    // swallowing it silently makes a broken picker impossible to diagnose.
    lastPickError = String(e);
    return null;
  }
}

/** Dart pickMultiImage, used by the Moments screen's gallery path. */
export async function pickPhotos(opts?: { quality?: number }): Promise<string[]> {
  try {
    const res = await ImagePicker.launchImageLibraryAsync({
      quality: q(opts?.quality ?? PHOTO_QUALITY),
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
    });
    if (res.canceled) return [];
    const out: string[] = [];
    for (const a of res.assets) {
      out.push(await shrink(a, PHOTO_MAX_WIDTH, PHOTO_MAX_HEIGHT, q(opts?.quality ?? PHOTO_QUALITY)));
    }
    return out;
  } catch (e) {
    lastPickError = String(e);
    return [];
  }
}

/** Why the last pick failed, for the screen to show rather than fail mutely. */
export function takeLastPickError(): string | null {
  const e = lastPickError;
  lastPickError = null;
  return e;
}
