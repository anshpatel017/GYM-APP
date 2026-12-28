import { sentenceCase, titleCase } from '../src/utils/format';

describe('titleCase', () => {
  test('leaves mixed case alone and de-shouts the rest', () => {
    expect(titleCase('Bar or sled weight')).toBe('Bar or sled weight');
    expect(titleCase('BAR OR SLED WEIGHT')).toBe('Bar or sled weight');
    expect(titleCase('')).toBe('');
    expect(titleCase('RIR')).toBe('RIR'); // short acronym, untouched
    expect(titleCase('TOP 3 LIFTS')).toBe('TOP 3 LIFTS'); // has a digit
    expect(titleCase('tiempo')).toBe('tiempo'); // already lowercase
  });
});

describe('sentenceCase', () => {
  test('de-shouts without titleCase exemptions', () => {
    // Dart ToolRow: "AGE" reads "Age", where titleCase leaves short words alone.
    expect(sentenceCase('AGE')).toBe('Age');
    expect(titleCase('AGE')).toBe('AGE');
    expect(sentenceCase('NECK')).toBe('Neck');
    expect(sentenceCase('HIP (for women)')).toBe('HIP (for women)'); // mixed case already
    expect(sentenceCase('WEIGHT LIFTED')).toBe('Weight lifted');
    expect(sentenceCase('Effort (RPE)')).toBe('Effort (RPE)');
    expect(sentenceCase('')).toBe('');
    expect(sentenceCase('123')).toBe('123'); // no letters: untouched
  });
});
