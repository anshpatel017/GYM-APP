import { toastDuration } from '../src/state/toast';

describe('toast dwell time', () => {
  // Dart showNotchToast: max(2200, 900 + words * 330).
  test('short messages hold the floor of 2.2s', () => {
    expect(toastDuration({ title: 'History merged' })).toBe(2200);
    expect(toastDuration({ title: 'Set deleted' })).toBe(2200);
  });

  test('longer ones stay up for as long as they take to read', () => {
    const r = { title: 'Exercise archived', subtitle: 'Find it under Exercises · Archived' };
    // 2 + 6 words; Dart splits on whitespace, so the "·" counts as one too.
    expect(toastDuration(r)).toBe(900 + 8 * 330);
    expect(toastDuration(r)).toBeGreaterThan(2200);
  });

  test('the subtitle counts toward the word total', () => {
    expect(toastDuration({ title: 'a b c d e f g h' })).toBe(toastDuration({ title: 'a b c d', subtitle: 'e f g h' }));
  });

  test('an explicit duration wins outright', () => {
    expect(toastDuration({ title: 'x', durationMs: 500 })).toBe(500);
  });
});
