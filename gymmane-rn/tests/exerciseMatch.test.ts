import {
  guessMuscle,
  matchExerciseByName,
  nameTokens,
  searchKey,
} from '../src/services/exerciseMatch';

describe('name tokenisation', () => {
  test('synonyms, accents, stop words', () => {
    expect(nameTokens('DB Bench Press')).toEqual(['dumbbell', 'bench', 'press']);
    expect(nameTokens('Push-ups')).toEqual(['push', 'up']); // pushups->push up, plural handled
    expect(searchKey('Barbell  Row')).toBe('barbell row');
    expect(nameTokens('Flyes')).toEqual(['fly']); // synonym flyes->fly
    expect(nameTokens('Squät')).toEqual(['squat']); // accent fold ä->a
  });

  test('guessMuscle', () => {
    expect(guessMuscle('Barbell Squat')).toBe('quads');
    expect(guessMuscle('Triceps Pushdown')).toBe('triceps');
    expect(guessMuscle('Barbell Bench Press')).toBe('chest');
    expect(guessMuscle('Lat Pulldown')).toBe('back');
  });
});

describe('matchExerciseByName', () => {
  test('exact catalog name', () => {
    expect(matchExerciseByName('Barbell Bench Press')?.id).toBe('EIeI8Vf');
  });
  test('fuzzy match stays on the right muscle', () => {
    expect(matchExerciseByName('bench press')?.primary).toBe('chest');
    expect(matchExerciseByName('Barbell Squat')?.name).toMatch(/squat/i);
  });
  test('no match for nonsense', () => {
    expect(matchExerciseByName('qwerty zzz nonsense')).toBeNull();
    expect(matchExerciseByName('')).toBeNull();
  });
});
