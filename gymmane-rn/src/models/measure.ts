/** Ported from lib/models/measure.dart */
import { parseDate, toDartIso } from '../utils/dates';
import type { Json } from './json';

export const kMeasureKeys = [
  'neck',
  'shoulders',
  'chest',
  'arm',
  'forearm',
  'waist',
  'hips',
  'thigh',
  'calf',
  'bodyfat',
] as const;

export class BodyMeasure {
  constructor(
    public readonly date: Date,
    public readonly key: string,
    public readonly value: number,
  ) {}

  toJson(): Json {
    return { d: toDartIso(this.date), k: this.key, v: this.value };
  }

  static fromJson(j: Json): BodyMeasure {
    return new BodyMeasure(
      parseDate((j['d'] as string | undefined) ?? '') ?? new Date(),
      (j['k'] as string | undefined) ?? '',
      j['v'] == null ? 0 : (j['v'] as number),
    );
  }
}
