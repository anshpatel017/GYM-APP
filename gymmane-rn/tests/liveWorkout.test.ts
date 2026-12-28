/**
 * Dart parity for live_workout.dart's _push() detail line.
 */
import { liveContent, titleCase } from '../src/services/liveWorkout';

const set = (over: Partial<Parameters<typeof liveContent>[0]['sets'][number]> = {}) => ({
  done: false,
  reps: 10,
  weightLabel: '60 kg',
  loggedLabel: null,
  ...over,
});

describe('liveContent', () => {
  it('names the exercise and the next set', () => {
    const c = liveContent({
      paused: false,
      exerciseName: 'Bench Press',
      sets: [set({ done: true }), set(), set()],
      index: 0,
      total: 3,
    });
    expect(c.title).toBe('Bench Press');
    expect(c.text).toBe('Set 2 of 3 · 10 × 60 kg');
    expect(c.sub).toBe('1/3');
  });

  it('says all done once every set is ticked, as Dart does', () => {
    const c = liveContent({
      paused: false,
      exerciseName: 'Bench Press',
      sets: [set({ done: true }), set({ done: true })],
      index: 1,
      total: 2,
    });
    expect(c.text).toBe('All sets done');
  });

  it('shows Paused ahead of everything else', () => {
    const c = liveContent({
      paused: true,
      exerciseName: 'Bench Press',
      sets: [set()],
      index: 0,
      total: 1,
    });
    expect(c.text).toBe('Paused');
    expect(c.paused).toBe(true);
  });

  it('drops the weight for a reps-only lift, as Dart does', () => {
    const c = liveContent({
      paused: false,
      exerciseName: 'Push-Up',
      sets: [set({ weightLabel: null, reps: 12 })],
      index: 0,
      total: 1,
    });
    expect(c.text).toBe('Set 1 of 1 · 12 reps');
  });

  it('prefers the logged label for a timed or distance set', () => {
    const c = liveContent({
      paused: false,
      exerciseName: 'Plank',
      sets: [set({ loggedLabel: '45 s' })],
      index: 0,
      total: 1,
    });
    expect(c.text).toBe('Set 1 of 1 · 45 s');
  });

  it('falls back to the app name with no exercise, and leaves the line empty', () => {
    const c = liveContent({ paused: false, exerciseName: null, sets: [], index: 0, total: 0 });
    expect(c.title).toBe('GymMane');
    expect(c.text).toBe('');
    expect(c.sub).toBeNull();
  });

  it('never prints an index past the end', () => {
    const c = liveContent({
      paused: false,
      exerciseName: 'Row',
      sets: [set()],
      index: 9,
      total: 3,
    });
    expect(c.sub).toBe('3/3');
  });
});

describe('titleCase', () => {
  it('turns Dart’s upper-case PAUSED into Paused', () => {
    expect(titleCase('PAUSED')).toBe('Paused');
    expect(titleCase('')).toBe('');
  });
});

/**
 * Dart parity for _push's action list — its order and its glyphs.
 */
import { liveActions } from '../src/services/liveWorkout';

describe('liveActions', () => {
  it('offers only Resume while paused, as Dart does', () => {
    const a = liveActions({ paused: true, resting: false, hasPendingSet: true, hasNextExercise: true });
    expect(a.map((x) => x.id)).toEqual(['pause']);
    expect(a[0]!.label).toBe('▶  Resume');
  });

  it('offers +15s and Skip rest while resting, then Pause', () => {
    const a = liveActions({ paused: false, resting: true, hasPendingSet: true, hasNextExercise: true });
    expect(a.map((x) => x.id)).toEqual(['add', 'skip', 'pause']);
    expect(a[0]!.label).toBe('+15 s');
    expect(a[1]!.label).toBe('Skip rest  ›');
  });

  it('offers Set done when a set is still pending', () => {
    const a = liveActions({ paused: false, resting: false, hasPendingSet: true, hasNextExercise: true });
    expect(a.map((x) => x.id)).toEqual(['done', 'pause']);
    expect(a[0]!.label).toBe('✓  Set done');
  });

  it('offers Next once the sets are done but another exercise waits', () => {
    const a = liveActions({ paused: false, resting: false, hasPendingSet: false, hasNextExercise: true });
    expect(a.map((x) => x.id)).toEqual(['next', 'pause']);
    expect(a[0]!.label).toBe('Next  ›');
  });

  it('falls back to Pause alone at the very end', () => {
    const a = liveActions({ paused: false, resting: false, hasPendingSet: false, hasNextExercise: false });
    expect(a.map((x) => x.id)).toEqual(['pause']);
    expect(a[0]!.label).toBe('❚❚  Pause');
  });

  it('prefers resting over a pending set, matching Dart’s if/else order', () => {
    const a = liveActions({ paused: false, resting: true, hasPendingSet: true, hasNextExercise: false });
    expect(a.map((x) => x.id)).toEqual(['add', 'skip', 'pause']);
  });
});
