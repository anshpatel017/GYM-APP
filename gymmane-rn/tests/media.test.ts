/**
 * Dart parity for lib/services/media_store.dart's helpers and for the
 * maxWidth/maxHeight downscale ImagePicker does for us in Flutter.
 */
import { extOf, isVideo, newMediaName, resetMediaSeqForTests } from '../src/media/naming';
import { fitWithin } from '../src/media/fit';

beforeEach(() => resetMediaSeqForTests());

describe('extOf', () => {
  it('lowercases the extension', () => {
    expect(extOf('/a/b/Shot.JPG')).toBe('jpg');
  });

  it("returns Dart's 'dat' when there is no usable extension", () => {
    expect(extOf('/a/b/noext')).toBe('dat');
    expect(extOf('/a/b/trailing.')).toBe('dat');
  });

  it('works on a content:// uri', () => {
    expect(extOf('file:///data/user/0/x/cache/abc.png')).toBe('png');
  });
});

describe('isVideo', () => {
  it('matches Dart’s video extension set', () => {
    for (const ext of ['mp4', 'mov', 'm4v', 'webm', 'mkv', '3gp', 'avi']) {
      expect(isVideo(`clip.${ext}`)).toBe(true);
    }
    expect(isVideo('shot.jpg')).toBe(false);
    expect(isVideo('shot.png')).toBe(false);
  });
});

describe('newMediaName', () => {
  it('keeps Dart’s id-micros-seq.ext shape', () => {
    const name = newMediaName('front', 'jpg');
    expect(name).toMatch(/^front-\d+-0\.jpg$/);
  });

  it('never collides within a run, which is what the counter is for', () => {
    const names = new Set([
      newMediaName('front', 'jpg'),
      newMediaName('front', 'jpg'),
      newMediaName('front', 'jpg'),
    ]);
    expect(names.size).toBe(3);
  });
});

describe('fitWithin', () => {
  it('scales a big photo down inside Dart’s 1440x1920 box', () => {
    // A 4000x3000 camera shot, landscape.
    expect(fitWithin(4000, 3000, 1440, 1920)).toEqual({ width: 1440, height: 1080 });
  });

  it('binds on height for a tall shot', () => {
    expect(fitWithin(3000, 4000, 1440, 1920)).toEqual({ width: 1440, height: 1920 });
  });

  it('never scales up, as Dart does not', () => {
    expect(fitWithin(800, 600, 1440, 1920)).toEqual({ width: 800, height: 600 });
  });

  it('uses the banner box for banners', () => {
    expect(fitWithin(4000, 3000, 1600, 900)).toEqual({ width: 1200, height: 900 });
  });

  it('leaves a degenerate size alone instead of dividing by zero', () => {
    expect(fitWithin(0, 0, 1440, 1920)).toEqual({ width: 0, height: 0 });
  });
});
