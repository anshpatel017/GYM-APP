/** Unit conversions and labels ported from lib/state/fit_core.dart. */
import { dartRound, fmt, round1 } from './num';

const LB_PER_KG = 2.20462;
const KM_PER_MILE = 1.609344;

export const KG_STEPS = [0.5, 1.0, 1.25, 2.0, 2.5, 5.0] as const;
export const LB_STEPS = [1.0, 2.5, 5.0, 10.0] as const;

export interface UnitState {
  units: string; // 'kg' | 'lb' (stored as a string, matching the Flutter model)
  stepKg: number;
  stepLb: number;
}

export class Units {
  constructor(private readonly s: UnitState) {}

  get units(): string {
    return this.s.units;
  }

  get isLb(): boolean {
    return this.s.units === 'lb';
  }

  toDisplayWeight(kg: number): number {
    return this.isLb ? kg * LB_PER_KG : kg;
  }

  fromDisplayWeight(shown: number): number {
    return this.isLb ? shown / LB_PER_KG : shown;
  }

  weightValue(kg: number): string {
    return fmt(round1(this.toDisplayWeight(kg)));
  }

  weightLabel(kg: number): string {
    return `${this.weightValue(kg)} ${this.units}`;
  }

  get weightStep(): number {
    return this.isLb ? this.s.stepLb : this.s.stepKg;
  }

  get plateStep(): number {
    return this.isLb ? 5 : 2.5;
  }

  get volumeUnit(): string {
    return this.isLb ? 'k lb' : 't';
  }

  volumeValue(kg: number): string {
    return fmt(round1(this.toDisplayWeight(kg) / 1000));
  }

  volumeLabel(kg: number): string {
    return `${this.volumeValue(kg)} ${this.volumeUnit}`;
  }

  get distanceUnit(): string {
    return this.isLb ? 'mi' : 'km';
  }

  toDisplayKm(km: number): number {
    return this.isLb ? km / KM_PER_MILE : km;
  }

  fromDisplayKm(shown: number): number {
    return this.isLb ? shown * KM_PER_MILE : shown;
  }

  distanceValue(km: number): string {
    return fmt(dartRound(this.toDisplayKm(km) * 100) / 100);
  }

  distanceLabel(km: number): string {
    return `${this.distanceValue(km)} ${this.distanceUnit}`;
  }

  get distanceStep(): number {
    return 0.1;
  }
}
