import { dartRound, durationLabel, fmt, round1, roundTo } from '../src/utils/num';
import { toDartIso, parseDate } from '../src/utils/dates';
import { Units } from '../src/utils/units';

describe('num helpers (Dart-faithful)', () => {
  test('round1 / roundTo', () => {
    expect(round1(116.6667)).toBe(116.7);
    expect(round1(2.25)).toBe(2.3);
    expect(roundTo(109.98, 2.5)).toBe(110);
    expect(roundTo(41, 2.5)).toBe(40);
  });

  test('dartRound rounds half away from zero (differs from Math.round for negatives)', () => {
    expect(dartRound(2.5)).toBe(3);
    expect(dartRound(-2.5)).toBe(-3);
    expect(Math.round(-2.5)).toBe(-2); // contrast
  });

  test('fmt drops trailing .0', () => {
    expect(fmt(2)).toBe('2');
    expect(fmt(2.5)).toBe('2.5');
    expect(fmt(100.0)).toBe('100');
  });

  test('durationLabel', () => {
    expect(durationLabel(90)).toBe('1:30');
    expect(durationLabel(3661)).toBe('1:01:01');
    expect(durationLabel(-5)).toBe('0:00');
    expect(durationLabel(59)).toBe('0:59');
  });
});

describe('dates (Flutter-compatible local ISO)', () => {
  test('toDartIso has no timezone suffix and ms precision', () => {
    expect(toDartIso(new Date(2026, 9, 25, 14, 30, 0, 0))).toBe('2026-10-25T14:30:00.000');
  });

  test('parse/format round-trip is timezone-independent', () => {
    const s = '2026-10-20T18:30:45.000';
    const d = parseDate(s);
    expect(d).not.toBeNull();
    expect(toDartIso(d as Date)).toBe(s);
  });

  test('parseDate accepts a date-only string', () => {
    const d = parseDate('2025-01-15');
    expect(d?.getFullYear()).toBe(2025);
    expect(d?.getMonth()).toBe(0);
    expect(d?.getDate()).toBe(15);
  });
});

describe('Units conversions', () => {
  const kg = new Units({ units: 'kg', stepKg: 2.5, stepLb: 5 });
  const lb = new Units({ units: 'lb', stepKg: 2.5, stepLb: 5 });

  test('kg labels', () => {
    expect(kg.weightLabel(100)).toBe('100 kg');
    expect(kg.weightValue(62.5)).toBe('62.5');
    expect(kg.volumeLabel(1234.5)).toBe('1.2 t');
    expect(kg.distanceUnit).toBe('km');
    expect(kg.weightStep).toBe(2.5);
  });

  test('lb conversions', () => {
    expect(lb.weightLabel(100)).toBe('220.5 lb');
    expect(lb.distanceUnit).toBe('mi');
    expect(lb.distanceValue(5)).toBe('3.11');
    expect(lb.weightStep).toBe(5);
    expect(lb.plateStep).toBe(5);
  });
});
