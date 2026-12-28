/**
 * The share seam's shared pieces. This file has **no** `.web` / `.native`
 * variant on purpose, so importing it never triggers Metro's platform
 * resolution — exactly as `blob.ts` does for the storage seam.
 *
 * `shareImage.native.ts` used to import these from `./shareImage`, which on
 * Android resolves back to `shareImage.native.ts` itself: the module imported
 * from a half-initialised copy of itself, and the share failed before it ever
 * reached the native module.
 */

/** Dart writes `gymmane-<kind>.png` into the temp directory. */
export function shareFileName(kind: string): string {
  return `gymmane-${kind}.png`;
}

/**
 * Dart captures at `pixelRatio: 3`, so the card leaves at three times its
 * logical size rather than at phone resolution.
 */
export const SHARE_PIXEL_RATIO = 3;

/**
 * A React Native view is already laid out in device pixels — logical size
 * times the screen density — so the multiplier that gets to Dart's 3x is what
 * is left over. On a 3x phone that is 1, and the view is captured at its own
 * size; it never goes below 1, so a denser screen keeps its own detail.
 */
export function captureScale(density: number): number {
  if (!Number.isFinite(density) || density <= 0) return 1;
  return Math.max(1, SHARE_PIXEL_RATIO / density);
}

export type ShareTarget = {
  /**
   * The view the native capture draws: a plain wrapper around the card, not
   * the `<Svg>` itself — `findNodeHandle` on react-native-svg's instance
   * resolved to nothing on the device.
   */
  view: unknown;
  /**
   * The card's `<Svg>`. Only the web half uses it, where react-native-svg
   * implements `toDataURL` over a canvas and there is no native module.
   */
  svg: unknown;
  kind: string;
  width: number;
  height: number;
};
