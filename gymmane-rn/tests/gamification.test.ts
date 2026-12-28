import { store } from '../src/state/store';
import { loadGymData } from '../src/persistence/gymData';
import { unseenAwards } from '../src/stats/awardState';
import { AwardId } from '../src/catalog/awards';

/**
 * Dart toggleGamification / unseenAwards in lib/state/awards_state.dart. RN
 * stored `gamify`, `awards` and `awardsSeen` in the blob and the Settings
 * row flipped the flag, but turning medals off left the backlog standing, so
 * switching them back on replayed every old win. Nothing drew the "not
 * looked at yet" dot either.
 */
beforeEach(() => {
  store.setState({ route: 'home', routeStack: [], data: loadGymData({}), rawDoc: {}, pendingAwards: [] });
});

function win(...ids: AwardId[]): void {
  const d = store.getState().data!;
  for (const id of ids) d.settings.awards[id] = new Date(2026, 10, 1);
}

describe('unseenAwards', () => {
  test('is empty with nothing won', () => {
    expect(unseenAwards(store.getState().data!)).toEqual([]);
  });

  test('lists what has been won but not looked at, in enum order', () => {
    win(AwardId.streak7, AwardId.firstWorkout);
    // Dart walks AwardId.values, so firstWorkout (2nd) comes before streak7 (6th).
    expect(unseenAwards(store.getState().data!)).toEqual([AwardId.firstWorkout, AwardId.streak7]);
  });

  test('a seen award drops out', () => {
    win(AwardId.firstWorkout, AwardId.streak7);
    store.getState().data!.settings.awardsSeen.push(AwardId.firstWorkout);
    expect(unseenAwards(store.getState().data!)).toEqual([AwardId.streak7]);
  });

  test('an award in awardsSeen that was never won stays out', () => {
    store.getState().data!.settings.awardsSeen.push(AwardId.tonne1);
    expect(unseenAwards(store.getState().data!)).toEqual([]);
  });
});

describe('toggleGamification', () => {
  test('turning it off marks everything won as seen and drops the queue', () => {
    win(AwardId.firstWorkout, AwardId.streak7);
    store.setState({ pendingAwards: [AwardId.firstWorkout, AwardId.streak7] });
    expect(store.getState().data!.settings.gamification).toBe(true);

    store.getState().toggleGamification();

    expect(store.getState().data!.settings.gamification).toBe(false);
    expect(store.getState().pendingAwards).toEqual([]);
    expect(unseenAwards(store.getState().data!)).toEqual([]);
  });

  test('turning it back on does not replay the old wins', () => {
    win(AwardId.firstWorkout);
    store.setState({ pendingAwards: [AwardId.firstWorkout] });
    store.getState().toggleGamification();
    store.getState().toggleGamification();

    expect(store.getState().data!.settings.gamification).toBe(true);
    expect(store.getState().pendingAwards).toEqual([]);
    expect(store.getState().nextCelebration()).toBeNull();
  });

  test('nothing is celebrated while it is off', () => {
    win(AwardId.firstWorkout);
    store.setState({ pendingAwards: [AwardId.firstWorkout] });
    store.getState().toggleGamification();
    expect(store.getState().nextCelebration()).toBeNull();
  });

  test('it does not mark seen on the way on, only on the way off', () => {
    store.getState().toggleGamification(); // -> off
    win(AwardId.streak3);
    store.getState().toggleGamification(); // -> on
    // The award arrived while it was off, so it is still unseen; Dart only
    // sweeps awardsSeen when switching off.
    expect(unseenAwards(store.getState().data!)).toEqual([AwardId.streak3]);
  });

  test('awardsSeen keeps no duplicates', () => {
    win(AwardId.firstWorkout);
    store.getState().data!.settings.awardsSeen.push(AwardId.firstWorkout);
    store.getState().toggleGamification();
    expect(store.getState().data!.settings.awardsSeen).toEqual([AwardId.firstWorkout]);
  });
});
