/**
 * Dart `sharePlan`'s filename rule (lib/screens/plan_import_sheet.dart): the
 * title when one is given, else the first routine's own name, slugged.
 */
import { planShareName } from '../src/services/planExport';
import { Routine } from '../src/models/workout';

const r = (name: string): Routine => new Routine('id1', name, []);

describe('planShareName', () => {
  test('uses the title when the caller gives one', () => {
    expect(planShareName([r('Push day')], 'New routine', 'Weekly plan')).toBe(
      'gymmane-weekly-plan.json',
    );
  });

  test("falls back to the first routine's name", () => {
    expect(planShareName([r('Push Day A')], 'New routine')).toBe('gymmane-push-day-a.json');
  });

  test('an unnamed routine takes the fallback name', () => {
    expect(planShareName([r('')], 'New routine')).toBe('gymmane-new-routine.json');
  });

  test('a name with nothing sluggable still makes a filename', () => {
    expect(planShareName([r('***')], 'New routine')).toBe('gymmane-plan.json');
  });

  test('an empty list is still a filename, not a crash', () => {
    expect(planShareName([], 'New routine')).toBe('gymmane-plan.json');
  });
});
