import {
  ImportFormat,
  detectFormat,
  needsUnitChoice,
  parseImport,
  parseWeights,
} from '../src/services/importFormats';

const LB_PER_KG = 2.2046226218;

describe('format detection', () => {
  test('recognises each app format', () => {
    expect(detectFormat('start_time,end_time,title,exercise_title,set_type,weight_kg,reps\n')).toBe(
      ImportFormat.hevy,
    );
    expect(detectFormat('Date,Workout Name,Exercise Name,Set Order,Weight,Reps\n')).toBe(
      ImportFormat.strong,
    );
    expect(detectFormat('date,title,exercise,set type,rir/rpe,weight,reps\n')).toBe(ImportFormat.lyfta);
    expect(detectFormat('Date,Exercise,Reps,Weight(kg),isWarmup\n')).toBe(ImportFormat.fitbod);
    expect(detectFormat('Date,Exercise,Category,Weight,Reps\n')).toBe(ImportFormat.fitnotes);
    expect(detectFormat('date,exercise,muscle,set,reps,weight_kg,volume_kg,est_1rm_kg\n')).toBe(
      ImportFormat.gymmane,
    );
    expect(detectFormat('Date,Weight\n2026-10-01,75\n')).toBe(ImportFormat.strongWeights);
    expect(detectFormat('Date,Weight,Fat_Percent,Note\n')).toBe(ImportFormat.hevyWeights);
    expect(detectFormat('foo,bar,baz\n')).toBe(ImportFormat.unknown);
  });

  test('openGym JSON is detected', () => {
    const json = JSON.stringify({ workouts: [], routines: [] });
    expect(detectFormat(json)).toBe(ImportFormat.openGym);
  });
});

describe('needsUnitChoice', () => {
  test('true only when weight column is unit-ambiguous', () => {
    expect(needsUnitChoice('Date,Workout Name,Exercise Name,Set Order,Weight,Reps\n')).toBe(true);
    expect(needsUnitChoice('Date,Workout Name,Exercise Name,Set Order,Weight (kg),Reps\n')).toBe(false);
    expect(needsUnitChoice('start_time,exercise_title,weight_kg,reps\n')).toBe(false);
  });
});

describe('parseImport (Hevy)', () => {
  const csv = [
    'start_time,end_time,title,exercise_title,set_type,weight_kg,reps',
    '2026-10-20 18:00:00,2026-10-20 19:00:00,Push,Bench Press,normal,60,5',
    '2026-10-20 18:00:00,2026-10-20 19:00:00,Push,Bench Press,normal,62.5,5',
    '2026-10-20 18:00:00,2026-10-20 19:00:00,Push,Bench Press,warmup,40,8',
  ].join('\n');

  test('groups a session, skips warm-ups, derives duration from end_time', () => {
    const res = parseImport(csv);
    expect(res.format).toBe(ImportFormat.hevy);
    expect(res.sessions).toHaveLength(1);
    const s = res.sessions[0];
    expect(s?.durationSec).toBe(3600);
    expect(s?.exercises).toHaveLength(1);
    expect(s?.exercises[0]?.name).toBe('Bench Press');
    expect(s?.exercises[0]?.sets).toHaveLength(2);
    expect(s?.exercises[0]?.sets[0]).toMatchObject({ reps: 5, weightKg: 60 });
  });
});

describe('parseImport (Strong, plain weight in lb)', () => {
  const csv = [
    'Date,Workout Name,Exercise Name,Set Order,Weight,Reps',
    '2026-10-20 18:00:00,Push,Bench Press,1,100,5',
  ].join('\n');

  test('plain weight converted from lb when isLb=true', () => {
    const res = parseImport(csv, true);
    expect(res.format).toBe(ImportFormat.strong);
    const w = res.sessions[0]?.exercises[0]?.sets[0]?.weightKg as number;
    expect(w).toBeCloseTo(100 / LB_PER_KG, 6);
  });
});

describe('parseWeights', () => {
  test('kg passthrough and lb conversion', () => {
    const csv = 'Date,Weight\n2026-10-01,75\n2026-10-08,abc\n';
    expect(parseWeights(csv).map((w) => w.kg)).toEqual([75]);
    expect(parseWeights(csv, true)[0]?.kg).toBeCloseTo(75 / LB_PER_KG, 6);
  });
});

describe('parseImport (openGym JSON)', () => {
  const backup = JSON.stringify({
    unit: 'kg',
    routines: [],
    customEx: [],
    workouts: [
      {
        start: Date.UTC(2026, 9, 20, 17, 0, 0),
        end: Date.UTC(2026, 9, 20, 18, 0, 0),
        entries: [
          { id: '0001', sets: [{ done: true, r: 5, w: 50 }, { done: true, r: 5, w: 50, warmup: true }] },
        ],
      },
    ],
    bodyweight: [{ d: '2026-10-01', w: 80 }],
  });

  test('maps source ids, skips warm-up/undone sets, reads bodyweight', () => {
    const res = parseImport(backup);
    expect(res.format).toBe(ImportFormat.openGym);
    expect(res.sessions).toHaveLength(1);
    expect(res.sessions[0]?.durationSec).toBe(3600);
    const ex = res.sessions[0]?.exercises[0];
    expect(ex?.id).toBe('TFqbd8t'); // kOpenGymIds['0001']
    expect(ex?.sets).toHaveLength(1); // the warmup set is dropped
    expect(ex?.sets[0]).toMatchObject({ reps: 5, weightKg: 50 });
    expect(res.weights[0]?.kg).toBe(80);
  });
});
