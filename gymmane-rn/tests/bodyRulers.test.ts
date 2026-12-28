/**
 * Dart parity for lib/widgets/body_rulers.dart: the bounds, steps and labels
 * each of the three wheels opens with.
 */
import {
  ageRuler,
  feetInches,
  heightRuler,
  weightRuler,
} from '../src/services/bodyRulers';

describe('ageRuler', () => {
  it("is Dart's 10..90 by 1, major every 5", () => {
    const r = ageRuler(28);
    expect([r.min, r.max, r.step, r.majorEvery]).toEqual([10, 90, 1, 5]);
    expect(r.value).toBe(28);
    expect(r.vertical).toBe(false);
  });

  it('stores a whole number of years', () => {
    expect(ageRuler(28).toStored(31.0)).toBe(31);
  });
});

describe('feetInches', () => {
  it("reads as Dart's feet′inches″", () => {
    expect(feetInches(71)).toBe("5′11″");
    expect(feetInches(72)).toBe('6′0″');
    expect(feetInches(40)).toBe('3′4″');
  });

  it('rounds before splitting, so 71.6 is 6′0″ not 5′11.6″', () => {
    expect(feetInches(71.6)).toBe('6′0″');
  });
});

describe('heightRuler', () => {
  it("is Dart's 100..250 cm by 1, major every 10", () => {
    const r = heightRuler(175, false);
    expect([r.min, r.max, r.step, r.majorEvery]).toEqual([100, 250, 1, 10]);
    expect(r.value).toBe(175);
    expect(r.unit).toBe('cm');
  });

  it("is Dart's 40..96 inches by 1, major every foot", () => {
    const r = heightRuler(180.34, true);
    expect([r.min, r.max, r.step, r.majorEvery]).toEqual([40, 96, 1, 12]);
    // 180.34cm is exactly 71 inches.
    expect(r.value).toBe(71);
    expect(r.label?.(71)).toBe("5′11″");
  });

  it('is the one Dart draws vertically, either way round', () => {
    expect(heightRuler(175, false).vertical).toBe(true);
    expect(heightRuler(175, true).vertical).toBe(true);
  });

  it('stores centimetres whichever ruler was used', () => {
    expect(heightRuler(175, false).toStored(182)).toBe(182);
    expect(heightRuler(175, true).toStored(71)).toBeCloseTo(180.34, 2);
  });
});

describe('weightRuler', () => {
  const asIs = (n: number): number => n;
  const toLb = (kg: number): number => kg * 2.20462;
  const fromLb = (lb: number): number => lb / 2.20462;

  it("is Dart's 30..250 kg by half a kilo", () => {
    const r = weightRuler(80, false, asIs, asIs);
    expect([r.min, r.max, r.step, r.majorEvery]).toEqual([30, 250, 0.5, 10]);
    expect(r.unit).toBe('kg');
  });

  it("is Dart's 66..550 lb by one pound", () => {
    const r = weightRuler(80, true, toLb, fromLb);
    expect([r.min, r.max, r.step, r.majorEvery]).toEqual([66, 550, 1, 10]);
    expect(r.unit).toBe('lb');
  });

  it('opens on the nearest half, since that is the kilo step', () => {
    // Dart: (toDisplayWeight(kg) * 2).round() / 2
    expect(weightRuler(80.3, false, asIs, asIs).value).toBe(80.5);
    expect(weightRuler(80.1, false, asIs, asIs).value).toBe(80);
  });

  it('stores kilos even when the wheel showed pounds', () => {
    expect(weightRuler(80, true, toLb, fromLb).toStored(176)).toBeCloseTo(79.83, 2);
  });

  it('lies flat, unlike the height wheel', () => {
    expect(weightRuler(80, false, asIs, asIs).vertical).toBe(false);
  });
});
