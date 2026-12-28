/** Ported from lib/models/live_session.dart — the resumable in-progress session. */
import { parseDate, toDartIso } from '../utils/dates';
import type { Json } from './json';
import { LoggedSet, SetKind, setKindFrom } from './workout';

export class SessionSet {
  constructor(
    public reps: number,
    public weight: number,
    public done: boolean,
    public kind: SetKind = SetKind.normal,
    public rpe: number | null = null,
    public sec: number | null = null,
    public km: number | null = null,
  ) {}

  get counts(): boolean {
    return this.kind !== SetKind.warmup;
  }

  get logged(): LoggedSet {
    return new LoggedSet(this.reps, this.weight, this.kind, this.rpe, this.sec, this.km);
  }

  copy(done = false): SessionSet {
    return new SessionSet(this.reps, this.weight, done, this.kind, this.rpe, this.sec, this.km);
  }

  toJson(): Json {
    const j: Json = { r: this.reps, w: this.weight, d: this.done };
    if (this.kind !== SetKind.normal) j['k'] = this.kind;
    if (this.rpe != null) j['e'] = this.rpe;
    if (this.sec != null) j['t'] = this.sec;
    if (this.km != null) j['km'] = this.km;
    return j;
  }

  static fromJson(j: Json): SessionSet {
    return new SessionSet(
      Math.trunc(j['r'] as number),
      j['w'] as number,
      (j['d'] as boolean | undefined) ?? false,
      setKindFrom(j['k']),
      j['e'] == null ? null : (j['e'] as number),
      j['t'] == null ? null : Math.trunc(j['t'] as number),
      j['km'] == null ? null : (j['km'] as number),
    );
  }
}

export class SessionExercise {
  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly primary: string,
    public sets: SessionSet[],
    public linkedNext = false,
    public readonly swappedFrom: string | null = null,
  ) {}

  get hasUndone(): boolean {
    return this.sets.some((s) => !s.done);
  }

  toJson(): Json {
    const j: Json = { id: this.id, n: this.name, p: this.primary, s: this.sets.map((s) => s.toJson()) };
    if (this.linkedNext) j['l'] = true;
    if (this.swappedFrom != null) j['sw'] = this.swappedFrom;
    return j;
  }

  static fromJson(j: Json): SessionExercise {
    return new SessionExercise(
      j['id'] as string,
      j['n'] as string,
      j['p'] as string,
      (j['s'] as Json[]).map((e) => SessionSet.fromJson(e)),
      (j['l'] as boolean | undefined) ?? false,
      (j['sw'] as string | undefined) ?? null,
    );
  }
}

export class WorkoutSession {
  exercises: SessionExercise[] = [];
  currentIndex = 0;
  complete = false;
  manual = false;
  routineId: string | null = null;
  name: string | null = null;
  loggedAt: Date | null = null;
  restEndsAt: Date | null = null;
  restFrozen: number | null = null;
  summaryVolume: number | null = null;
  summarySets: number | null = null;
  summaryDuration: number | null = null;

  get restRemaining(): number | null {
    if (this.restFrozen != null) return this.restFrozen;
    if (this.restEndsAt == null) return null;
    const left = this.restEndsAt.getTime() - Date.now();
    return left <= 0 ? null : Math.ceil(left / 1000);
  }

  clearRest(): void {
    this.restEndsAt = null;
    this.restFrozen = null;
  }

  toJson(): Json {
    const j: Json = {
      ex: this.exercises.map((e) => e.toJson()),
      i: this.currentIndex,
      c: this.complete,
      at: this.loggedAt ? toDartIso(this.loggedAt) : null,
      sv: this.summaryVolume,
      ss: this.summarySets,
      sd: this.summaryDuration,
    };
    if (this.manual) j['m'] = true;
    if (this.routineId != null) j['r'] = this.routineId;
    if (this.name != null) j['n'] = this.name;
    if (this.restEndsAt != null) j['re'] = toDartIso(this.restEndsAt);
    if (this.restFrozen != null) j['rf'] = this.restFrozen;
    return j;
  }

  static fromJson(j: Json): WorkoutSession {
    const s = new WorkoutSession();
    s.exercises = (j['ex'] as Json[]).map((e) => SessionExercise.fromJson(e));
    s.currentIndex = j['i'] == null ? 0 : Math.trunc(j['i'] as number);
    s.complete = (j['c'] as boolean | undefined) ?? false;
    s.manual = (j['m'] as boolean | undefined) ?? false;
    s.routineId = (j['r'] as string | undefined) ?? null;
    s.name = (j['n'] as string | undefined) ?? null;
    s.loggedAt = parseDate((j['at'] as string | undefined) ?? '');
    s.restEndsAt = parseDate((j['re'] as string | undefined) ?? '');
    s.restFrozen = j['rf'] == null ? null : Math.trunc(j['rf'] as number);
    s.summaryVolume = j['sv'] == null ? null : Math.trunc(j['sv'] as number);
    s.summarySets = j['ss'] == null ? null : Math.trunc(j['ss'] as number);
    s.summaryDuration = j['sd'] == null ? null : Math.trunc(j['sd'] as number);
    return s;
  }
}
