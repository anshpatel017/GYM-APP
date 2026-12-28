/**
 * Dart `medalShort` (lib/widgets/medal_shelf.dart): the compact number under
 * a medal, so "12,000 kg" does not run off the tile.
 */
import { medalShort } from '../src/stats/awardState';

describe('medalShort', () => {
  test('leaves anything under a thousand alone', () => {
    expect(medalShort(0)).toBe('0');
    expect(medalShort(7)).toBe('7');
    expect(medalShort(999)).toBe('999');
  });

  test('a round thousand drops the decimal, as Dart does', () => {
    expect(medalShort(1000)).toBe('1k');
    expect(medalShort(25000)).toBe('25k');
  });

  test('anything else keeps one decimal', () => {
    expect(medalShort(1200)).toBe('1.2k');
    expect(medalShort(12345)).toBe('12.3k');
  });

  test('rounds before deciding, so 999.6 is a thousand', () => {
    expect(medalShort(999.6)).toBe('1k');
  });
});
