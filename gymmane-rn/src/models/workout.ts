/** Ported from lib/models/workout.dart — logged workouts, routines, plans, PRs. */
import { parseDate, toDartIso } from '../utils/dates';
import type { Json } from './json';

export enum SetKind {
  normal = 0,
  warmup = 1,
  drop = 2,
  failure = 3,
  restPause = 4,
}

const SET_KIND_COUNT = 5;

/** Dart: setKindFrom(raw) — clamp an int index into SetKind. */
export function setKindFrom(raw: unknown): SetKind {
  const i = typeof raw === 'number' ? Math.trunc(raw) : 0;
  return Math.min(Math.max(i, 0), SET_KIND_COUNT - 1) as SetKind;
}

/** Epley/RPE percentage table from lib/models/workout.dart (31 entries). */
const RPE_TABLE = [
  1.0, 0.978, 0.955, 0.939, 0.922, 0.907, 0.892, 0.878, 0.863, 0.85, 0.837, 0.824, 0.811, 0.799,
  0.786, 0.774, 0.762, 0.751, 0.739, 0.723, 0.707, 0.694, 0.68, 0.667, 0.653, 0.64, 0.626, 0.613,
  0.599, 0.586, 0.574,
];

/** Dart: rpePercent(reps, rpe) — returns null outside the table's valid domain. */
export function rpePercent(reps: number, rpe: number | null | undefined): number | null {
  if (rpe == null || rpe < 6 || rpe > 10 || reps < 1 || reps > 12) return null;
  const i = (reps - 1) * 2 + Math.round((10 - rpe) * 2);
  return i < RPE_TABLE.length ? (RPE_TABLE[i] as number) : null;
}

export class LoggedSet {
  constructor(
    public readonly reps: number,
    public readonly weight: number,
    public readonly kind: SetKind = SetKind.normal,
    public readonly rpe: number | null = null,
    public readonly sec: number | null = null,
    public readonly km: number | null = null,
  ) {}

  get counts(): boolean {
    return this.kind !== SetKind.warmup;
  }

  get volume(): number {
    return this.reps * this.weight;
  }

  get oneRm(): number {
    if (this.reps <= 0) return 0;
    const pct = rpePercent(this.reps, this.rpe);
    return pct == null ? this.weight * (1 + this.reps / 30) : this.weight / pct;
  }

  toJson(): Json {
    const j: Json = { r: this.reps, w: this.weight };
    if (this.kind !== SetKind.normal) j['k'] = this.kind;
    if (this.rpe != null) j['e'] = this.rpe;
    if (this.sec != null) j['t'] = this.sec;
    if (this.km != null) j['km'] = this.km;
    return j;
  }

  static fromJson(j: Json): LoggedSet {
    return new LoggedSet(
      Math.trunc(j['r'] as number),
      (j['w'] as number) + 0,
      setKindFrom(j['k']),
      j['e'] == null ? null : (j['e'] as number),
      j['t'] == null ? null : Math.trunc(j['t'] as number),
      j['km'] == null ? null : (j['km'] as number),
    );
  }
}

export class LoggedExercise {
  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly primary: string,
    public readonly sets: LoggedSet[],
  ) {}

  get workingSets(): LoggedSet[] {
    return this.sets.filter((s) => s.counts);
  }

  get volume(): number {
    return this.workingSets.reduce((s, x) => s + x.volume, 0);
  }

  get topWeight(): number {
    const w = this.workingSets;
    return w.length === 0 ? 0 : Math.max(...w.map((s) => s.weight));
  }

  get bestOneRm(): number {
    const w = this.workingSets;
    return w.length === 0 ? 0 : Math.max(...w.map((s) => s.oneRm));
  }

  toJson(): Json {
    return { id: this.id, n: this.name, p: this.primary, s: this.sets.map((s) => s.toJson()) };
  }

  static fromJson(j: Json): LoggedExercise {
    return new LoggedExercise(
      j['id'] as string,
      j['n'] as string,
      j['p'] as string,
      (j['s'] as Json[]).map((e) => LoggedSet.fromJson(e)),
    );
  }
}

export class LoggedSession {
  constructor(
    public readonly date: Date,
    public durationSec: number,
    public readonly exercises: LoggedExercise[],
    public readonly routineId: string | null = null,
    public name: string | null = null,
  ) {}

  get volume(): number {
    return this.exercises.reduce((s, e) => s + e.volume, 0);
  }

  get setCount(): number {
    return this.exercises.reduce((s, e) => s + e.workingSets.length, 0);
  }

  toJson(): Json {
    const j: Json = {
      d: toDartIso(this.date),
      dur: this.durationSec,
      ex: this.exercises.map((e) => e.toJson()),
    };
    if (this.routineId != null) j['r'] = this.routineId;
    if (this.name != null) j['n'] = this.name;
    return j;
  }

  static fromJson(j: Json): LoggedSession {
    const date = parseDate(j['d'] as string);
    if (date == null) throw new Error(`LoggedSession: unparseable date ${String(j['d'])}`);
    return new LoggedSession(
      date,
      j['dur'] == null ? 0 : Math.trunc(j['dur'] as number),
      (j['ex'] as Json[]).map((e) => LoggedExercise.fromJson(e)),
      (j['r'] as string | undefined) ?? null,
      (j['n'] as string | undefined) ?? null,
    );
  }
}

export class BodyweightEntry {
  constructor(
    public readonly date: Date,
    public readonly kg: number,
  ) {}

  toJson(): Json {
    return { d: toDartIso(this.date), kg: this.kg };
  }

  static fromJson(j: Json): BodyweightEntry {
    const date = parseDate(j['d'] as string);
    if (date == null) throw new Error(`BodyweightEntry: unparseable date ${String(j['d'])}`);
    return new BodyweightEntry(date, j['kg'] as number);
  }
}

export class PlannedSet {
  constructor(
    public readonly reps: number | null = null,
    public readonly weightKg: number | null = null,
    public readonly kind: SetKind = SetKind.normal,
    public readonly sec: number | null = null,
    public readonly km: number | null = null,
  ) {}

  /**
   * Dart PlannedSet.copyWith. `autoWeight: true` clears the weight back to
   * "carry on from last session", which a plain `weightKg` cannot express.
   */
  copyWith(p: {
    reps?: number | null;
    weightKg?: number | null;
    kind?: SetKind;
    sec?: number | null;
    km?: number | null;
    autoWeight?: boolean;
  }): PlannedSet {
    return new PlannedSet(
      p.reps ?? this.reps,
      p.autoWeight === true ? null : (p.weightKg ?? this.weightKg),
      p.kind ?? this.kind,
      p.sec ?? this.sec,
      p.km ?? this.km,
    );
  }

  toJson(): Json {
    const j: Json = {};
    if (this.reps != null) j['r'] = this.reps;
    if (this.weightKg != null) j['w'] = this.weightKg;
    if (this.kind !== SetKind.normal) j['k'] = this.kind;
    if (this.sec != null) j['t'] = this.sec;
    if (this.km != null) j['km'] = this.km;
    return j;
  }

  static fromJson(j: Json): PlannedSet {
    return new PlannedSet(
      j['r'] == null ? null : Math.trunc(j['r'] as number),
      j['w'] == null ? null : (j['w'] as number),
      setKindFrom(j['k']),
      j['t'] == null ? null : Math.trunc(j['t'] as number),
      j['km'] == null ? null : (j['km'] as number),
    );
  }
}

export class Routine {
  constructor(
    public readonly id: string,
    public name: string,
    public readonly exerciseIds: string[],
    public readonly sets: Record<string, number> = {},
    public readonly chained: Set<string> = new Set(),
    public readonly plan: Record<string, PlannedSet[]> = {},
    public readonly rest: Record<string, number> = {},
    public group = '',
    public color = -1,
  ) {}

  toJson(): Json {
    const j: Json = { id: this.id, n: this.name, ex: this.exerciseIds };
    if (Object.keys(this.rest).length) j['r'] = { ...this.rest };
    if (Object.keys(this.sets).length) j['s'] = { ...this.sets };
    if (this.chained.size) j['c'] = [...this.chained];
    if (this.group.length) j['g'] = this.group;
    if (this.color >= 0) j['k'] = this.color;
    if (Object.keys(this.plan).length) {
      const p: Json = {};
      for (const [k, v] of Object.entries(this.plan)) p[k] = v.map((s) => s.toJson());
      j['p'] = p;
    }
    return j;
  }

  static fromJson(j: Json): Routine {
    const sets: Record<string, number> = {};
    for (const [k, v] of Object.entries((j['s'] as Json) ?? {})) sets[k] = Math.trunc(v as number);
    const rest: Record<string, number> = {};
    for (const [k, v] of Object.entries((j['r'] as Json) ?? {})) {
      rest[k] = Math.min(Math.max(Math.trunc(v as number), 0), 600);
    }
    const plan: Record<string, PlannedSet[]> = {};
    for (const [k, v] of Object.entries((j['p'] as Json) ?? {})) {
      plan[k] = (v as Json[]).map((s) => PlannedSet.fromJson(s));
    }
    return new Routine(
      j['id'] as string,
      j['n'] as string,
      ((j['ex'] as string[] | undefined) ?? []).slice(),
      sets,
      new Set(((j['c'] as string[] | undefined) ?? []).slice()),
      plan,
      rest,
      (j['g'] as string | undefined) ?? '',
      j['k'] == null ? -1 : Math.trunc(j['k'] as number),
    );
  }
}

export enum PrKind {
  weight = 0,
  distance = 1,
  time = 2,
  reps = 3,
}

export function prScore(kind: PrKind, s: LoggedSet): number {
  switch (kind) {
    case PrKind.weight:
      return s.weight;
    case PrKind.distance:
      return s.km ?? 0;
    case PrKind.time:
      return s.sec ?? 0;
    case PrKind.reps:
      return s.reps;
  }
}

export interface PersonalRecord {
  id: string;
  name: string;
  kind: PrKind;
  best: number;
  oneRm: number;
}
