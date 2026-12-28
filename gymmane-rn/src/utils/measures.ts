/** Body-measurement conversions + selectors, ported from lib/state/measures_state.dart. */
import { BodyMeasure, kMeasureKeys } from '../models/measure';
import { fmt, round1 } from './num';

const CM_PER_INCH = 2.54;

/**
 * Dart `t.measureName(key)`: the ARB carries these in all 18 languages under
 * `measureNeck`, `measureChest` and so on. MEASURE_LABELS below is the
 * English fallback, not the label.
 */
export function measureNameKey(key: string): string {
  return `measure${key.charAt(0).toUpperCase()}${key.slice(1)}`;
}

export const MEASURE_LABELS: Record<string, string> = {
  neck: 'Neck',
  shoulders: 'Shoulders',
  chest: 'Chest',
  arm: 'Arm',
  forearm: 'Forearm',
  waist: 'Waist',
  hips: 'Hips',
  thigh: 'Thigh',
  calf: 'Calf',
  bodyfat: 'Body fat',
};

export class Measures {
  constructor(private readonly s: { units: string }) {}

  get isInches(): boolean {
    return this.s.units === 'lb';
  }
  get lengthUnit(): string {
    return this.isInches ? 'in' : 'cm';
  }
  isPercent(key: string): boolean {
    return key === 'bodyfat';
  }
  toDisplayMeasure(key: string, raw: number): number {
    return this.isPercent(key) || !this.isInches ? raw : raw / CM_PER_INCH;
  }
  fromDisplayMeasure(key: string, shown: number): number {
    return this.isPercent(key) || !this.isInches ? shown : shown * CM_PER_INCH;
  }
  /** Dart toDisplayCm / fromDisplayCm: a plain length, not a measurement. */
  toDisplayCm(cm: number): number {
    return this.isInches ? cm / CM_PER_INCH : cm;
  }
  fromDisplayCm(shown: number): number {
    return this.isInches ? shown * CM_PER_INCH : shown;
  }
  /** Dart cmLabel. */
  cmLabel(cm: number): string {
    return `${fmt(round1(this.toDisplayCm(cm)))} ${this.lengthUnit}`;
  }
  /**
   * Dart heightLabel: a height in imperial reads as feet and inches
   * (5' 10"), never as a run of inches.
   */
  heightLabel(cm: number): string {
    if (!this.isInches) return `${fmt(Math.round(cm))} cm`;
    const inches = Math.round(cm / CM_PER_INCH);
    return `${Math.trunc(inches / 12)}\u2032 ${inches % 12}\u2033`;
  }
  /** Dart heightStep / cmStep / girthStep: how far one tap moves each one. */
  get heightStep(): number {
    return this.isInches ? CM_PER_INCH : 1;
  }
  get cmStep(): number {
    return this.isInches ? CM_PER_INCH / 2 : 1;
  }
  get girthStep(): number {
    return this.isInches ? CM_PER_INCH / 4 : 0.5;
  }
  measureUnit(key: string): string {
    return this.isPercent(key) ? '%' : this.lengthUnit;
  }
  measureValue(key: string, raw: number): string {
    return fmt(round1(this.toDisplayMeasure(key, raw)));
  }
  measureLabel(key: string, raw: number): string {
    return `${this.measureValue(key, raw)} ${this.measureUnit(key)}`;
  }
  /** Oldest→newest display values, for a sparkline. */
  series(measures: BodyMeasure[], key: string): number[] {
    return [...measureHistory(measures, key)].reverse().map((m) => this.toDisplayMeasure(key, m.value));
  }
  /** Change since the previous reading (display units), or null. */
  change(measures: BodyMeasure[], key: string): number | null {
    const h = measureHistory(measures, key);
    if (h.length < 2) return null;
    return round1(this.toDisplayMeasure(key, (h[0] as BodyMeasure).value) - this.toDisplayMeasure(key, (h[1] as BodyMeasure).value));
  }
}

/** Dart measureHistory: readings for a key, newest first. */
export function measureHistory(measures: BodyMeasure[], key: string): BodyMeasure[] {
  return measures.filter((m) => m.key === key).sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function latestMeasure(measures: BodyMeasure[], key: string): BodyMeasure | null {
  return measureHistory(measures, key)[0] ?? null;
}

export function trackedMeasures(measures: BodyMeasure[]): string[] {
  return kMeasureKeys.filter((k) => latestMeasure(measures, k) != null);
}
