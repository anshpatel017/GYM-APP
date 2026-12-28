/** Ported from lib/models/exercise.dart */
import type { Json } from './json';

export const kExerciseModeIds = ['cardio', 'time'] as const;
export const kExerciseKinds = ['strength', 'calisthenics', 'cardio', 'stretch'] as const;

export interface Muscle {
  readonly id: string;
  readonly label: string;
  readonly view: 'front' | 'back';
}

export class Exercise {
  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly primary: string,
    public readonly secondary: string[],
    public readonly equipment: string,
    public readonly difficulty: string,
    public readonly art: string,
    public readonly steps: string[],
    public readonly mode = '',
    public readonly aliases: string[] = [],
    public readonly kind = '',
  ) {}

  copyWith(p: Partial<Omit<Exercise, 'id' | 'art' | 'copyWith' | 'toJson'>>): Exercise {
    return new Exercise(
      this.id,
      p.name ?? this.name,
      p.primary ?? this.primary,
      p.secondary ?? this.secondary,
      p.equipment ?? this.equipment,
      p.difficulty ?? this.difficulty,
      this.art,
      p.steps ?? this.steps,
      p.mode ?? this.mode,
      p.aliases ?? this.aliases,
      p.kind ?? this.kind,
    );
  }

  toJson(): Json {
    const j: Json = { id: this.id, n: this.name, p: this.primary, e: this.equipment, d: this.difficulty };
    if (this.secondary.length) j['s'] = this.secondary;
    if (this.steps.length) j['st'] = this.steps;
    if (this.mode.length) j['k'] = this.mode;
    if (this.aliases.length) j['a'] = this.aliases;
    if (this.kind.length) j['ty'] = this.kind;
    return j;
  }

  static fromJson(j: Json): Exercise {
    const primary = j['p'] as string;
    const secondary = (((j['s'] as unknown[]) ?? []) as unknown[])
      .filter((m): m is string => typeof m === 'string')
      .filter((m) => m !== primary);
    const mode = kExerciseModeIds.includes(j['k'] as (typeof kExerciseModeIds)[number])
      ? (j['k'] as string)
      : '';
    const kind = kExerciseKinds.includes(j['ty'] as (typeof kExerciseKinds)[number])
      ? (j['ty'] as string)
      : '';
    return new Exercise(
      j['id'] as string,
      j['n'] as string,
      primary,
      secondary,
      (j['e'] as string | undefined) ?? 'Other',
      (j['d'] as string | undefined) ?? 'Beginner',
      '',
      (((j['st'] as unknown[]) ?? []) as unknown[]).filter((s): s is string => typeof s === 'string'),
      mode,
      (((j['a'] as unknown[]) ?? []) as unknown[]).filter((s): s is string => typeof s === 'string'),
      kind,
    );
  }
}
