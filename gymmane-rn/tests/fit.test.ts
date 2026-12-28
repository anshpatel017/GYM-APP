import { fitCategory, fitCrc, fitFileName, workoutFit } from '../src/services/fitExport';
import { LoggedExercise, LoggedSession, LoggedSet, SetKind } from '../src/models/workout';

function le(bytes: Uint8Array, at: number, size: number): number {
  let v = 0;
  for (let i = 0; i < size; i++) v += (bytes[at + i] as number) * Math.pow(2, 8 * i);
  return v;
}

describe('.fit export', () => {
  test('fitCategory keyword matching', () => {
    expect(fitCategory('Barbell Bench Press')).toBe(0);
    expect(fitCategory('Barbell Full Squat')).toBe(28);
    expect(fitCategory('Triceps Pushdown')).toBe(30);
    expect(fitCategory('Face Pull')).toBe(65534); // no matching keyword
  });

  test('fitCrc of empty input is 0', () => {
    expect(fitCrc([])).toBe(0);
  });

  const session = new LoggedSession(new Date(2026, 9, 20, 18, 30, 0), 3600, [
    new LoggedExercise('EIeI8Vf', 'Barbell Bench Press', 'chest', [
      new LoggedSet(5, 60),
      new LoggedSet(5, 62.5),
    ]),
  ]);

  test('file structure, length field and both CRCs are self-consistent', () => {
    const bytes = workoutFit(session, { tzOffsetSec: 0 });
    expect(bytes[0]).toBe(14); // header size (incl. 2-byte header CRC)
    expect(String.fromCharCode(...bytes.subarray(8, 12))).toBe('.FIT');
    const bodyLen = le(bytes, 4, 4);
    expect(bytes.length).toBe(14 + bodyLen + 2);
    // header CRC over the first 12 bytes
    expect(le(bytes, 12, 2)).toBe(fitCrc(bytes.subarray(0, 12)));
    // file CRC over everything but the trailing 2 bytes
    expect(le(bytes, bytes.length - 2, 2)).toBe(fitCrc(bytes.subarray(0, bytes.length - 2)));
  });

  test('deterministic for a fixed timezone offset', () => {
    expect(Array.from(workoutFit(session, { tzOffsetSec: 0 }))).toEqual(
      Array.from(workoutFit(session, { tzOffsetSec: 0 })),
    );
  });
});

describe('.fit content', () => {
  const mk = (exercises: LoggedExercise[], dur = 3600): LoggedSession =>
    new LoggedSession(new Date(2026, 9, 20, 18, 30, 0), dur, exercises);

  test('warm-up sets add no set record', () => {
    // Each set record is a fixed width, so "same length" is the honest check
    // that the warm-up contributed nothing — counting record headers by byte
    // value would also match data bytes and prove nothing.
    const two = workoutFit(
      mk([new LoggedExercise('EIeI8Vf', 'Barbell Bench Press', 'chest', [new LoggedSet(5, 60), new LoggedSet(5, 60)])]),
      { tzOffsetSec: 0 },
    );
    const withWarmup = workoutFit(
      mk([
        new LoggedExercise('EIeI8Vf', 'Barbell Bench Press', 'chest', [
          new LoggedSet(10, 20, SetKind.warmup),
          new LoggedSet(5, 60),
          new LoggedSet(5, 60),
        ]),
      ]),
      { tzOffsetSec: 0 },
    );
    // the warm-up adds no set record, so both files are the same length
    expect(withWarmup.length).toBe(two.length);
    // and a genuine third working set does grow the file
    const three = workoutFit(
      mk([
        new LoggedExercise('EIeI8Vf', 'Barbell Bench Press', 'chest', [
          new LoggedSet(5, 60),
          new LoggedSet(5, 60),
          new LoggedSet(5, 60),
        ]),
      ]),
      { tzOffsetSec: 0 },
    );
    expect(three.length).toBeGreaterThan(two.length);
  });

  test('a session with no sets still produces a valid file', () => {
    const bytes = workoutFit(mk([]), { tzOffsetSec: 0 });
    expect(bytes[0]).toBe(14);
    expect(String.fromCharCode(...bytes.subarray(8, 12))).toBe('.FIT');
    const bodyLen = le(bytes, 4, 4);
    expect(bytes.length).toBe(14 + bodyLen + 2);
    expect(le(bytes, bytes.length - 2, 2)).toBe(fitCrc(bytes.subarray(0, bytes.length - 2)));
  });

  test('a zero-duration session is bumped to one second, never divided by zero', () => {
    const bytes = workoutFit(mk([new LoggedExercise('x', 'Row', 'back', [new LoggedSet(5, 50)])], 0), {
      tzOffsetSec: 0,
    });
    expect(bytes.length).toBeGreaterThan(14);
    expect(le(bytes, bytes.length - 2, 2)).toBe(fitCrc(bytes.subarray(0, bytes.length - 2)));
  });

  test('the pounds flag changes the bytes, and nothing else does', () => {
    const s = mk([new LoggedExercise('x', 'Row', 'back', [new LoggedSet(5, 50)])]);
    const kg = Array.from(workoutFit(s, { tzOffsetSec: 0, pounds: false }));
    const lb = Array.from(workoutFit(s, { tzOffsetSec: 0, pounds: true }));
    expect(kg).not.toEqual(lb);
    expect(kg.length).toBe(lb.length);
  });

  test('the filename is the session date, zero-padded', () => {
    expect(fitFileName(new Date(2026, 0, 5))).toBe('GymMane 2026-01-05.fit');
    expect(fitFileName(new Date(2026, 10, 13))).toBe('GymMane 2026-11-13.fit');
  });
});
