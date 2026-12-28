/** Ported from lib/models/progress_shot.dart */
import { parseDate, toDartIso } from '../utils/dates';
import type { Json } from './json';

export const kPoses = ['front', 'side', 'back'] as const;

export class ProgressEntry {
  constructor(
    public readonly id: string,
    public readonly date: Date,
    public readonly shots: Record<string, string> = {},
    public readonly weightKg: number | null = null,
    public readonly note = '',
  ) {}

  get isEmpty(): boolean {
    return Object.keys(this.shots).length === 0;
  }

  get media(): string[] {
    return kPoses.map((p) => this.shots[p]).filter((s): s is string => !!s && s.length > 0);
  }

  shot(pose: string): string | null {
    const name = this.shots[pose];
    return name == null || name.length === 0 ? null : name;
  }

  toJson(): Json {
    const j: Json = { id: this.id, d: toDartIso(this.date), s: { ...this.shots } };
    if (this.weightKg != null) j['w'] = this.weightKg;
    if (this.note.length) j['n'] = this.note;
    return j;
  }

  static fromJson(j: Json): ProgressEntry {
    const shots: Record<string, string> = {};
    for (const [k, v] of Object.entries((j['s'] as Json) ?? {})) {
      if ((kPoses as readonly string[]).includes(k) && typeof v === 'string' && v.length > 0) {
        shots[k] = v;
      }
    }
    return new ProgressEntry(
      (j['id'] as string | undefined) ?? '',
      parseDate((j['d'] as string | undefined) ?? '') ?? new Date(),
      shots,
      j['w'] == null ? null : (j['w'] as number),
      (j['n'] as string | undefined) ?? '',
    );
  }
}
