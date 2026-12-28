import { colorOf, palettes, themeFor, MAX_TEXT_SCALE } from '../src/theme/tokens';

describe('theme tokens', () => {
  test('ARGB → color string', () => {
    expect(colorOf(0xff0a0a0a)).toBe('#0a0a0a');
    expect(colorOf(0xffffffff)).toBe('#ffffff');
    expect(colorOf(0x80000000)).toBe('rgba(0, 0, 0, 0.502)');
    expect(colorOf(0x1affffff)).toBe('rgba(255, 255, 255, 0.102)');
  });

  test('palettes carry the exact brand colours', () => {
    expect(palettes.dark.accent).toBe('#d9a184');
    expect(palettes.dark.bg).toBe('#0a0a0a');
    expect(palettes.amoled.bg).toBe('#000000');
    expect(palettes.light.text).toBe('#1a1713');
    expect(palettes.light.accent).toBe('#9e4e27');
  });

  test('themeFor resolves pref + system brightness', () => {
    expect(themeFor('amoled')).toBe(palettes.amoled);
    expect(themeFor('light')).toBe(palettes.light);
    expect(themeFor('dark')).toBe(palettes.dark);
    expect(themeFor('system', true)).toBe(palettes.dark);
    expect(themeFor('system', false)).toBe(palettes.light);
  });

  test('text scale clamp matches the app', () => {
    expect(MAX_TEXT_SCALE).toBe(1.15);
  });
});
