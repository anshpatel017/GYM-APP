/** Ported from lib/models/note.dart */
import { parseDate } from '../utils/dates';
import { toDartIso } from '../utils/dates';
import type { Json } from './json';

export enum NoteKind {
  note = 0,
  plan = 1,
  done = 2,
  pain = 3,
}
const NOTE_KIND_COUNT = 4;

export class GymNote {
  constructor(
    public readonly id: string,
    public readonly exerciseId: string,
    public readonly date: Date,
    public readonly kind: NoteKind,
    public readonly text: string,
    public readonly media: string[],
    public readonly createdAt: Date,
  ) {}

  get isGeneral(): boolean {
    return this.exerciseId.length === 0;
  }

  get title(): string {
    return this.text.trim().split('\n')[0] ?? '';
  }

  get body(): string {
    const lines = this.text.trim().split('\n');
    return lines.length > 1 ? lines.slice(1).join('\n').trim() : '';
  }

  toJson(): Json {
    const j: Json = {
      id: this.id,
      x: this.exerciseId,
      d: toDartIso(this.date),
      k: this.kind,
      t: this.text,
      c: toDartIso(this.createdAt),
    };
    if (this.media.length) j['m'] = this.media;
    return j;
  }

  static fromJson(j: Json): GymNote {
    const created = parseDate((j['c'] as string | undefined) ?? '') ?? new Date();
    const kindIdx = j['k'] == null ? 0 : Math.trunc(j['k'] as number);
    return new GymNote(
      (j['id'] as string | undefined) ?? '',
      (j['x'] as string | undefined) ?? '',
      parseDate((j['d'] as string | undefined) ?? '') ?? created,
      Math.min(Math.max(kindIdx, 0), NOTE_KIND_COUNT - 1) as NoteKind,
      (j['t'] as string | undefined) ?? '',
      (((j['m'] as unknown[]) ?? []) as unknown[]).filter((s): s is string => typeof s === 'string'),
      created,
    );
  }
}
