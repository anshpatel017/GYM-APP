/**
 * Dart captures the share card at a fixed `pixelRatio: 3`. A React Native
 * view is already laid out in device pixels, so the multiplier that gets us
 * there is 3 / density — see src/platform/shareImage.native.ts.
 */
import { SHARE_PIXEL_RATIO, captureScale } from '../src/platform/shareImage';


describe('captureScale', () => {
  test('a 3x screen needs no extra scaling', () => {
    expect(captureScale(3)).toBe(1);
  });

  test('a 2x screen is captured at 1.5 to reach Dart 3x', () => {
    expect(captureScale(2)).toBe(1.5);
  });

  test('never scales below 1, so a 4x screen keeps its own detail', () => {
    expect(captureScale(4)).toBe(1);
  });

  test('a nonsense density falls back to the view size', () => {
    expect(captureScale(0)).toBe(1);
    expect(captureScale(Number.NaN)).toBe(1);
  });

  test('Dart ratio is 3', () => {
    expect(SHARE_PIXEL_RATIO).toBe(3);
  });
});
