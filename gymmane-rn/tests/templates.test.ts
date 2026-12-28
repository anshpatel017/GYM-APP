import { kProgramTemplates, resolveTemplate } from '../src/catalog/programTemplates';
import { matchExerciseByName } from '../src/services/exerciseMatch';

const byId = (id: string) => kProgramTemplates.find((t) => t.id === id);

describe('program templates', () => {
  test('all 9 templates present', () => {
    expect(kProgramTemplates).toHaveLength(9);
    expect(kProgramTemplates.map((t) => t.id)).toEqual([
      'fullbody', 'ppl', 'upperlower', 'abcd', 'abcde', 'stronglifts', 'startingstrength', 'rr', 'home',
    ]);
  });

  test('resolveTemplate matches names to catalog ids with weekdays', () => {
    const days = resolveTemplate(byId('fullbody') as never);
    expect(days.map((d) => d.weekday)).toEqual([1, 3, 5]);
    // Barbell Bench Press is an exact catalog name.
    expect(days[0]?.exercises.map((e) => e.id)).toContain('EIeI8Vf');
    // Most of the 6 names resolve.
    expect((days[0]?.exercises.length ?? 0)).toBeGreaterThanOrEqual(5);
  });

  test('stronglifts resolves its compound lifts', () => {
    const days = resolveTemplate(byId('stronglifts') as never);
    const a = days[0]?.exercises ?? [];
    expect(a.find((e) => e.id === 'EIeI8Vf')?.sets).toBe(5); // Barbell Bench Press, 5 sets
    expect(matchExerciseByName('Barbell Squat')?.name).toMatch(/squat/i);
  });
});
