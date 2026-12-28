/**
 * Dart parity for share_sheet.dart's `_available` and its kind fallback.
 */
import { availableShareKinds, resolveShareKind } from '../src/services/shareKinds';

describe('availableShareKinds', () => {
  it('always offers streak and body', () => {
    expect(availableShareKinds(0)).toEqual(['streak', 'body']);
  });

  it('withholds compare until there is a pair to compare', () => {
    // Dart: `if (fit.comparePair != null) ShareKind.compare`, and comparePair
    // itself needs two entries.
    expect(availableShareKinds(1)).toEqual(['streak', 'body']);
    expect(availableShareKinds(2)).toEqual(['streak', 'body', 'compare']);
    expect(availableShareKinds(9)).toEqual(['streak', 'body', 'compare']);
  });

  it('keeps Dart’s order, which is the order the toggle draws', () => {
    expect(availableShareKinds(5)[2]).toBe('compare');
  });
});

describe('resolveShareKind', () => {
  it('keeps a kind that is on offer', () => {
    expect(resolveShareKind('compare', ['streak', 'body', 'compare'])).toBe('compare');
  });

  it('falls back to the first when the pick is not on offer', () => {
    // Opening the sheet at `compare` from the Compare screen after the
    // timeline has lost an entry: Dart shows Streak, not an empty card.
    expect(resolveShareKind('compare', ['streak', 'body'])).toBe('streak');
  });

  it('leaves the other two alone', () => {
    expect(resolveShareKind('body', ['streak', 'body'])).toBe('body');
    expect(resolveShareKind('streak', ['streak', 'body'])).toBe('streak');
  });
});
