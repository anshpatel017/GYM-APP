import { exportCsv } from '../src/services/csvExport';
import { detectFormat, parseImport, ImportFormat } from '../src/services/importFormats';
import { LoggedExercise, LoggedSession, LoggedSet } from '../src/models/workout';

const sessions = [
  new LoggedSession(new Date(2026, 9, 20, 18, 30, 0), 3600, [
    new LoggedExercise('EIeI8Vf', 'Barbell Bench Press', 'chest', [
      new LoggedSet(5, 60),
      new LoggedSet(5, 62.5),
    ]),
  ]),
];

describe('CSV export', () => {
  test('header + a formatted row', () => {
    const csv = exportCsv(sessions);
    expect(csv.split('\n')[0]).toBe(
      'date,exercise,muscle,set,reps,weight_kg,volume_kg,est_1rm_kg,distance_km,duration_s,rpe',
    );
    expect(csv).toContain('2026-10-20,Barbell Bench Press,chest,1,5,60,300,70,,,');
  });

  test('exported CSV is re-detected as gymmane and round-trips sets', () => {
    const csv = exportCsv(sessions);
    expect(detectFormat(csv)).toBe(ImportFormat.gymmane);
    const res = parseImport(csv);
    const ex = res.sessions[0]?.exercises[0];
    expect(ex?.name).toBe('Barbell Bench Press');
    expect(ex?.muscle).toBe('chest');
    expect(ex?.sets.map((s) => [s.reps, s.weightKg])).toEqual([
      [5, 60],
      [5, 62.5],
    ]);
  });
});
