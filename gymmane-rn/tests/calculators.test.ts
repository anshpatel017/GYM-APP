import {
  activityLabel,
  bmi,
  bmiCategory,
  bmr,
  bodyFatNavy,
  defaultPlateSteps,
  dotsScore,
  estimate1RM,
  ffmiLevel,
  ffmiScore,
  loadableTotal,
  macros,
  platesPerSide,
  rpeOneRm,
  rpeTargetLoad,
  strengthLevel,
  tdee,
  warmupSets,
  wilksScore,
} from '../src/utils/calculators';
import { rpePercent } from '../src/models/workout';

describe('1RM & RPE', () => {
  test('Epley estimate', () => {
    expect(estimate1RM(100, 5)).toBe(116.7);
    expect(estimate1RM(100, 1)).toBe(103.3);
  });

  test('rpePercent domain + table', () => {
    expect(rpePercent(5, 8)).toBe(0.811);
    expect(rpePercent(1, 10)).toBe(1.0);
    expect(rpePercent(5, null)).toBeNull();
    expect(rpePercent(13, 9)).toBeNull();
    expect(rpePercent(5, 5)).toBeNull();
  });

  test('RPE load calculator', () => {
    expect(rpeOneRm(100, 5, 8)).toBe(123.3);
    expect(rpeTargetLoad(123.3, 3, 9, 2.5)).toBe(110);
  });
});

describe('BMI', () => {
  test('value + category', () => {
    expect(bmi(75, 175)).toBe(24.5);
    expect(bmiCategory(24.5)).toBe('Normal');
    expect(bmiCategory(17)).toBe('Underweight');
    expect(bmiCategory(27)).toBe('Overweight');
    expect(bmiCategory(31)).toBe('Obese');
  });
});

describe('Calories / macros', () => {
  test('Mifflin-St Jeor + TDEE + macros', () => {
    const b = bmr('male', 75, 175, 28);
    expect(b).toBe(1708.75);
    expect(tdee(b, 1.55)).toBe(2649);
    expect(macros(2649)).toEqual({ protein: 199, carbs: 265, fat: 88 });
    expect(activityLabel(1.2)).toBe('Sedentary');
    expect(activityLabel(1.55)).toBe('Moderate');
  });

  test('female BMR differs by 166 from male', () => {
    expect(bmr('male', 70, 170, 30) - bmr('female', 70, 170, 30)).toBeCloseTo(166, 6);
  });
});

describe('Body fat (US Navy) & FFMI', () => {
  test('navy formula clamps and rounds', () => {
    expect(bodyFatNavy('male', 175, 38, 84, 95)).toBe(16.2);
  });

  test('ffmi score + level', () => {
    expect(ffmiScore(75, 175, 15)).toBe(21.1);
    expect(ffmiLevel(21.1, 'male')).toBe(2);
    expect(ffmiLevel(21.1, 'female')).toBe(3); // +3 adjustment
  });
});

describe('Plates & warm-up', () => {
  test('platesPerSide + loadableTotal (kg)', () => {
    const steps = defaultPlateSteps(false);
    expect(platesPerSide(100, 20, steps)).toEqual([
      { weight: 25, count: 1 },
      { weight: 15, count: 1 },
    ]);
    expect(loadableTotal(100, 20, steps)).toBe(100);
    expect(loadableTotal(102, 20, steps)).toBe(100); // not loadable exactly
  });

  test('warmupSets ramp', () => {
    expect(warmupSets(100, 2.5)).toEqual([
      { pct: '40%', reps: 10, weight: 40 },
      { pct: '60%', reps: 5, weight: 60 },
      { pct: '80%', reps: 3, weight: 80 },
      { pct: '90%', reps: 1, weight: 90 },
    ]);
  });
});

describe('DOTS / Wilks', () => {
  test('scores land in the expected band and level', () => {
    const dots = dotsScore('male', 420, 80);
    expect(dots).toBeCloseTo(289.6, 0);
    expect(strengthLevel(dots)).toBe(1);

    const wilks = wilksScore('male', 420, 80);
    expect(wilks).toBeCloseTo(286.7, 0);
    expect(strengthLevel(wilks)).toBe(1);
  });

  test('strengthLevel thresholds', () => {
    expect(strengthLevel(249)).toBe(0);
    expect(strengthLevel(250)).toBe(1);
    expect(strengthLevel(399)).toBe(2);
    expect(strengthLevel(400)).toBe(3); // s < 400 is level 2, so 400 is level 3
    expect(strengthLevel(475)).toBe(4);
  });
});
