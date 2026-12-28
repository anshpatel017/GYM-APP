/**
 * Which share cards the sheet offers, ported from share_sheet.dart's
 * `_available` and its fallback `kinds.contains(_kind) ? _kind : kinds.first`.
 *
 * Kept out of the component so the gating can be tested: the compare card is
 * the only one with a precondition, and getting it wrong shows as an empty
 * card rather than an error.
 */
export type ShareKindId = 'streak' | 'body' | 'compare';

/** Dart kShareCardSize. Here rather than beside the component so the export
 *  maths can be asserted without pulling React Native into the test. */
export const SHARE_CARD = { width: 340, height: 425 };

/**
 * Dart _available: streak and body always, compare only when there is a pair
 * to compare — that is, at least two progress entries.
 */
export function availableShareKinds(progressEntryCount: number): ShareKindId[] {
  return progressEntryCount >= 2
    ? ['streak', 'body', 'compare']
    : ['streak', 'body'];
}

/**
 * Dart's fallback: the sheet can be opened at a kind that is not on offer —
 * from the Compare screen, say, after the timeline has lost an entry — and
 * then shows the first available one instead of an empty card.
 */
export function resolveShareKind(
  picked: ShareKindId,
  available: readonly ShareKindId[],
): ShareKindId {
  return available.includes(picked) ? picked : (available[0] as ShareKindId);
}
