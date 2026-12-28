/**
 * Dart parity for the capture half of share_sheet.dart's `_share()`.
 */
import { SHARE_PIXEL_RATIO, shareCardImage, shareFileName } from '../src/platform/shareImage';
import { SHARE_CARD } from '../src/services/shareKinds';

describe('shareFileName', () => {
  it("is Dart's gymmane-<kind>.png", () => {
    expect(shareFileName('streak')).toBe('gymmane-streak.png');
    expect(shareFileName('body')).toBe('gymmane-body.png');
    expect(shareFileName('compare')).toBe('gymmane-compare.png');
  });
});

describe('SHARE_PIXEL_RATIO', () => {
  it("matches Dart's toImage(pixelRatio: 3)", () => {
    expect(SHARE_PIXEL_RATIO).toBe(3);
  });

  it('gives a card big enough to be worth sharing', () => {
    // 340x425 at 3x, which is what Flutter exports.
    expect(SHARE_CARD.width * SHARE_PIXEL_RATIO).toBe(1020);
    expect(SHARE_CARD.height * SHARE_PIXEL_RATIO).toBe(1275);
  });
});

describe('the neutral seam', () => {
  it('reports failure rather than pretending, where there is no platform', () => {
    // Jest resolves the neutral module; a caller must treat false as "not
    // shared" and toast, which is what the sheet does.
    return expect(
      shareCardImage({ view: null, svg: null, kind: 'streak', width: 340, height: 425 }),
    ).resolves.toBe(false);
  });
});
