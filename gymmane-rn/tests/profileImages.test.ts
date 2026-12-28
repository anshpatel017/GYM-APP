/**
 * Dart parity for the profile photo and cover: the sizes Dart caps them at,
 * and the fact that both live base64 on the profile rather than in the media
 * store.
 */
import {
  AVATAR_MAX_HEIGHT,
  AVATAR_MAX_WIDTH,
  AVATAR_QUALITY,
  BANNER_MAX_HEIGHT,
  BANNER_MAX_WIDTH,
  BANNER_QUALITY,
} from '../src/platform/imagePicker';
import { Profile } from '../src/models/profile';

describe('the sizes Dart picks at', () => {
  it('caps the profile photo at 512x512 quality 80', () => {
    // settings_screen.dart _pickPhoto.
    expect([AVATAR_MAX_WIDTH, AVATAR_MAX_HEIGHT, AVATAR_QUALITY]).toEqual([512, 512, 80]);
  });

  it('caps the cover at 1600x900 quality 82', () => {
    // settings_screen.dart _pickBanner.
    expect([BANNER_MAX_WIDTH, BANNER_MAX_HEIGHT, BANNER_QUALITY]).toEqual([1600, 900, 82]);
  });

  it('keeps the photo far smaller than a progress shot', () => {
    // It is base64'd into the saved document, so its size is the document's.
    expect(AVATAR_MAX_WIDTH * AVATAR_MAX_HEIGHT).toBeLessThan(
      BANNER_MAX_WIDTH * BANNER_MAX_HEIGHT,
    );
  });
});

describe('where they are stored', () => {
  it('round-trips base64 on the profile, under Dart’s own keys', () => {
    const p = new Profile();
    p.photo = 'AAAA';
    p.banner = 'BBBB';
    const j = p.toJson();
    expect(j['photo']).toBe('AAAA');
    expect(j['banner']).toBe('BBBB');
    const back = Profile.fromJson(j);
    expect(back.photo).toBe('AAAA');
    expect(back.banner).toBe('BBBB');
  });

  it('omits them when unset, as Dart does', () => {
    // Dart: `if (photo.isNotEmpty) 'photo': photo`.
    const j = new Profile().toJson();
    expect('photo' in j).toBe(false);
    expect('banner' in j).toBe(false);
  });

  it('treats clearing as the empty string, not a missing key', () => {
    const p = new Profile();
    p.photo = 'AAAA';
    p.photo = '';
    expect('photo' in p.toJson()).toBe(false);
  });
});
