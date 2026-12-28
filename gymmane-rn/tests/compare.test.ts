/**
 * Dart parity for the compare half of lib/state/timeline_state.dart.
 */
import {
  comparePair,
  compareDays,
  compareWeightDelta,
  posesWithBoth,
  seedCompare,
  shotFileFor,
  timelineAsc,
  trackSpots,
} from '../src/stats/compare';
import { ProgressEntry } from '../src/models/progressShot';

const d = (iso: string): Date => new Date(iso);

function entry(
  id: string,
  iso: string,
  shots: Record<string, string> = {},
  weightKg: number | null = null,
): ProgressEntry {
  return new ProgressEntry(id, d(iso), shots, weightKg);
}

// Deliberately out of order, since the store holds the timeline newest-first.
const a = entry('a', '2026-01-01T00:00:00', { front: 'a-front.jpg', side: 'a-side.jpg' }, 80);
const b = entry('b', '2026-02-01T00:00:00', { front: 'b-front.jpg' }, 78.4);
const c = entry('c', '2026-03-02T00:00:00', { front: 'c-front.jpg', side: 'c-side.jpg' }, null);

describe('timelineAsc', () => {
  it('sorts oldest first, whatever order the store holds', () => {
    expect(timelineAsc([c, a, b]).map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('comparePair', () => {
  it('needs two entries', () => {
    expect(comparePair([], null, null)).toBeNull();
    expect(comparePair([a], null, null)).toBeNull();
  });

  it('defaults to the ends of the timeline', () => {
    const pair = comparePair([c, a, b], null, null);
    expect(pair?.from.id).toBe('a');
    expect(pair?.to.id).toBe('c');
  });

  it('honours an explicit pick on either side', () => {
    const pair = comparePair([c, a, b], 'b', 'c');
    expect(pair?.from.id).toBe('b');
    expect(pair?.to.id).toBe('c');
  });

  it('falls back to the ends when an id no longer resolves', () => {
    // Dart's recovery after the selected entry is deleted.
    const pair = comparePair([c, a, b], 'gone', 'also-gone');
    expect(pair?.from.id).toBe('a');
    expect(pair?.to.id).toBe('c');
  });
});

describe('compareDays', () => {
  it('counts the days between, as a positive number', () => {
    expect(compareDays(comparePair([a, b], null, null))).toBe(31);
  });

  it('reads the same with the pair the other way round', () => {
    expect(compareDays({ from: c, to: a })).toBe(compareDays({ from: a, to: c }));
  });

  it('is zero with no pair', () => {
    expect(compareDays(null)).toBe(0);
  });
});

describe('compareWeightDelta', () => {
  const asIs = (kg: number): number => kg;

  it('is the change in display units, to one decimal', () => {
    expect(compareWeightDelta(comparePair([a, b], null, null), asIs)).toBe(-1.6);
  });

  it('converts before subtracting, so pounds do not round twice', () => {
    const lb = (kg: number): number => kg * 2.20462;
    expect(compareWeightDelta({ from: a, to: b }, lb)).toBe(-3.5);
  });

  it('is null unless both entries carry a weight', () => {
    // Dart hides the line rather than showing a delta against nothing.
    expect(compareWeightDelta({ from: a, to: c }, asIs)).toBeNull();
    expect(compareWeightDelta(null, asIs)).toBeNull();
  });
});

describe('posesWithBoth', () => {
  it('keeps only poses shot on both days, in kPoses order', () => {
    expect(posesWithBoth({ from: a, to: c })).toEqual(['front', 'side']);
  });

  it('drops a pose missing from either side', () => {
    expect(posesWithBoth({ from: a, to: b })).toEqual(['front']);
  });

  it('is empty with no pair', () => {
    expect(posesWithBoth(null)).toEqual([]);
  });
});

describe('shotFileFor', () => {
  it('takes the named pose', () => {
    expect(shotFileFor(a, 'side')).toBe('a-side.jpg');
  });

  it("falls back to the entry's first photo when no pose is in common", () => {
    expect(shotFileFor(a, null)).toBe('a-front.jpg');
  });

  it('is null when the entry has no photo at all', () => {
    expect(shotFileFor(entry('x', '2026-01-01T00:00:00'), null)).toBeNull();
    expect(shotFileFor(a, 'back')).toBeNull();
  });
});

describe('seedCompare', () => {
  const shots = [c, a, b];

  it('fills the ids from the ends when they are unset', () => {
    expect(seedCompare(shots, { fromId: null, toId: null, pose: 'front' })).toEqual({
      fromId: 'a',
      toId: 'c',
      pose: 'front',
    });
  });

  it('leaves an existing pick alone', () => {
    const v = seedCompare(shots, { fromId: 'b', toId: 'c', pose: 'front' });
    expect(v?.fromId).toBe('b');
    expect(v?.toId).toBe('c');
  });

  it('moves the pose only when it is not in the pair', () => {
    // 'back' is in neither entry, so Dart drops to the first pose that is.
    expect(seedCompare(shots, { fromId: null, toId: null, pose: 'back' })?.pose).toBe('front');
    // 'side' is in both a and c, so it stays.
    expect(seedCompare(shots, { fromId: null, toId: null, pose: 'side' })?.pose).toBe('side');
  });

  it('leaves the pose alone when the pair shares none, rather than guessing', () => {
    const noShots = [entry('p', '2026-01-01T00:00:00'), entry('q', '2026-02-01T00:00:00')];
    expect(seedCompare(noShots, { fromId: null, toId: null, pose: 'back' })?.pose).toBe('back');
  });

  it('is null when there is nothing to compare', () => {
    expect(seedCompare([a], { fromId: null, toId: null, pose: 'front' })).toBeNull();
  });
});

describe('trackSpots', () => {
  const d1 = d('2026-01-01T00:00:00');
  const d2 = d('2026-01-11T00:00:00');
  const d3 = d('2026-01-21T00:00:00');

  it('places each entry on the rail as a fraction of the span', () => {
    expect(trackSpots([d1, d2, d3], d1, d3)).toEqual([0, 0.5, 1]);
  });

  it('drops entries outside the pair, since the rail only spans the two', () => {
    const before = d('2025-12-01T00:00:00');
    const after = d('2026-02-01T00:00:00');
    expect(trackSpots([before, d1, d2, d3, after], d1, d3)).toEqual([0, 0.5, 1]);
  });

  it('collapses a same-day pair instead of dividing by zero', () => {
    expect(trackSpots([d1], d1, d1)).toEqual([0]);
  });

  it('keeps both ends, which Dart draws larger', () => {
    const spots = trackSpots([d1, d2, d3], d1, d3);
    expect(spots[0]).toBe(0);
    expect(spots[spots.length - 1]).toBe(1);
  });
});
