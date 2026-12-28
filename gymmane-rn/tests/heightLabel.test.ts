import { Measures } from '../src/utils/measures';

/**
 * Dart heightLabel / heightStep / girthStep in measures_state.dart. RN had
 * none of them and printed a height in imperial as a run of inches ("70 in")
 * where Flutter shows feet and inches.
 */
const metric = new Measures({ units: 'kg' });
const imperial = new Measures({ units: 'lb' });

describe('heightLabel', () => {
  test('metric is whole centimetres', () => {
    expect(metric.heightLabel(178)).toBe('178 cm');
    expect(metric.heightLabel(177.6)).toBe('178 cm');
  });

  test('imperial is feet and inches', () => {
    expect(imperial.heightLabel(178)).toBe('5′ 10″');
    expect(imperial.heightLabel(152.4)).toBe('5′ 0″');
    expect(imperial.heightLabel(213.36)).toBe('7′ 0″');
  });

  test('it never shows twelve inches', () => {
    for (let cm = 140; cm <= 220; cm += 0.5) {
      const label = imperial.heightLabel(cm);
      const inches = Number(label.split('′ ')[1]?.replace('″', ''));
      expect(inches).toBeGreaterThanOrEqual(0);
      expect(inches).toBeLessThan(12);
    }
  });
});

describe('steps', () => {
  test('metric steps are round numbers', () => {
    expect(metric.heightStep).toBe(1);
    expect(metric.cmStep).toBe(1);
    expect(metric.girthStep).toBe(0.5);
  });

  test('imperial steps are an inch, a half and a quarter', () => {
    expect(imperial.heightStep).toBeCloseTo(2.54, 5);
    expect(imperial.cmStep).toBeCloseTo(1.27, 5);
    expect(imperial.girthStep).toBeCloseTo(0.635, 5);
  });

  test('one imperial height step moves the label by exactly one inch', () => {
    const before = imperial.heightLabel(177.8); // 5' 10"
    const after = imperial.heightLabel(177.8 + imperial.heightStep);
    expect(before).toBe('5′ 10″');
    expect(after).toBe('5′ 11″');
  });
});

describe('cmLabel and the plain conversions', () => {
  test('metric passes the number through', () => {
    expect(metric.cmLabel(38)).toBe('38 cm');
    expect(metric.toDisplayCm(38)).toBe(38);
    expect(metric.fromDisplayCm(38)).toBe(38);
  });

  test('imperial converts and rounds to one decimal', () => {
    expect(imperial.cmLabel(38)).toBe('15 in');
    expect(imperial.toDisplayCm(2.54)).toBeCloseTo(1, 5);
    expect(imperial.fromDisplayCm(1)).toBeCloseTo(2.54, 5);
  });

  test('a value survives the round trip', () => {
    expect(imperial.fromDisplayCm(imperial.toDisplayCm(91.4))).toBeCloseTo(91.4, 5);
  });
});
