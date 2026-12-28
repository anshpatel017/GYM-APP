/**
 * Native half of share_sheet.dart's `_share()`.
 *
 * Flutter captures the card with `RenderRepaintBoundary.toImage(pixelRatio: 3)`
 * and hands the PNG to share_plus. React Native has no view rasteriser of its
 * own, and `react-native-view-shot` — the usual answer — needs React Native
 * 0.80; this project is on 0.76.5.
 *
 * **How this used to work, and why it didn't (PARITY_TASKS C4).** The card is
 * one SVG tree, so react-native-svg's `toDataURL` could rasterise it. It did:
 * a verified PNG, 125,620 base64 characters for the streak card. Then the
 * first `expo-file-system` call threw Hermes'
 * `RangeError: Maximum call stack size exceeded (native stack depth)`, every
 * time, before anything was written — and three ways of getting off the
 * capture's stack (a zero-delay yield, a 50ms yield, a fresh timer) all
 * failed at the same point.
 *
 * **What it does now.** `ViewShotModule.kt` — our own, in the Kotlin we
 * already write for the widgets and the live notification — draws the view,
 * encodes the PNG and writes it, all on the native side. JS sends a view tag,
 * one integer, and gets back a path; the base64 string that broke this is
 * gone, and so is the file-system call that threw. The share intent is
 * native too, through this app's own FileProvider.
 *
 * It is no longer SVG-only either: `findNodeHandle` works on any view, so the
 * same path can capture anything that is laid out.
 *
 * **Still unverified on hardware.** This was written without a device to run
 * it on; the Kotlin compiles and the JS path is exercised on the web build,
 * but the capture itself has not been seen.
 *
 * One older finding is kept here in case anyone goes back to `toDataURL`:
 * it accepts `{width, height}`, but the Android module reads them with
 * `ReadableMap.getInt()` while a JS number crosses the bridge as a double, so
 * `getInt` throws inside the UI-thread runnable and the callback never fires
 * at all. It has to be called with no options.
 */
import { NativeModules, PixelRatio, Platform, findNodeHandle } from 'react-native';

// Imported from the variant-free file: `./shareImage` would resolve back to
// this very module on Android (see shareImageShared.ts).
import { captureScale, shareFileName, type ShareTarget } from './shareImageShared';

export {
  shareFileName,
  SHARE_PIXEL_RATIO,
  captureScale,
  type ShareTarget,
} from './shareImageShared';

type Native = {
  capture(tag: number, name: string, scale: number): Promise<string | null>;
  shareFile(path: string, mime: string, title: string): Promise<boolean>;
};

const native = (NativeModules as { GymManeViewShot?: Native }).GymManeViewShot ?? null;

/**
 * The view behind a ref, as a tag the native side can resolve.
 *
 * The caller passes a plain `<View collapsable={false}>` wrapping the card.
 * Both of those matter: `findNodeHandle` on the `<Svg>` instance came back
 * null on the device, and a plain View without `collapsable={false}` is
 * optimised out of the Android hierarchy and has no node to find.
 */
function tagOf(target: ShareTarget): number | null {
  const ref = target.view;
  if (ref == null) return null;
  const tag = findNodeHandle(ref as Parameters<typeof findNodeHandle>[0]);
  return typeof tag === 'number' && tag > 0 ? tag : null;
}

export async function shareCardImage(t: ShareTarget): Promise<boolean> {
  if (Platform.OS !== 'android' || native == null) return false;
  const tag = tagOf(t);
  if (tag == null) return false;

  try {
    const path = await native.capture(tag, shareFileName(t.kind), captureScale(PixelRatio.get()));
    if (path == null) return false;
    // Dart passes subject: 'GymMane'.
    return await native.shareFile(path, 'image/png', 'GymMane');
  } catch {
    // Dart's _share swallows the error and toasts shareFailed; the caller
    // does the toast, so a false is all it needs from here.
    return false;
  }
}
