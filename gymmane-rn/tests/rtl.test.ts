import { isRtl, RTL_LOCALES, setLocale, getLocale } from '../src/i18n/i18n';
import { backChevron, Ic } from '../src/icons/paths';
import { PH_REGULAR } from '../src/icons/codepoints';

afterEach(() => setLocale('en'));

describe('right-to-left languages', () => {
  test('only Arabic and Farsi read right-to-left', () => {
    expect(isRtl('ar')).toBe(true);
    expect(isRtl('fa')).toBe(true);
    expect(isRtl('en')).toBe(false);
    expect(isRtl('de')).toBe(false);
    expect(isRtl('zh')).toBe(false);
    expect([...RTL_LOCALES].sort()).toEqual(['ar', 'fa']);
  });

  test('setLocale accepts an RTL language and reports it back', () => {
    setLocale('ar');
    expect(getLocale()).toBe('ar');
    expect(isRtl(getLocale())).toBe(true);
  });

  test('an unknown code falls back to English, not to RTL', () => {
    setLocale('zz');
    expect(getLocale()).toBe('en');
    expect(isRtl(getLocale())).toBe(false);
  });

  test('the back chevron flips with direction', () => {
    expect(backChevron(false)).toBe(Ic.chevronLeft);
    expect(backChevron(true)).toBe(Ic.chevronRight);
    // and the two really are different glyphs
    expect(Ic.chevronLeft[0]!.d).not.toBe(Ic.chevronRight[0]!.d);
  });

  test('the regular caret exists in both directions, so neither renders blank', () => {
    expect(PH_REGULAR.caretRight).toBeGreaterThan(0);
    expect(PH_REGULAR.caretLeft).toBeGreaterThan(0);
    expect(PH_REGULAR.caretLeft).not.toBe(PH_REGULAR.caretRight);
  });
});
