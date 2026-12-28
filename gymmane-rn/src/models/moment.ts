/**
 * A dated photo, ported from lib/state/moments_state.dart's Moment.
 *
 * `file` is a basename inside the app's own media store (see
 * src/platform/mediaStore.ts), never the picker's temporary URI — the same
 * rule Dart follows, so a backup stays small and nothing breaks when Android
 * reclaims its cache.
 */
import { parseDate, toDartIso } from '../utils/dates';
import type { Json } from './json';

export class Moment {
  constructor(
    public readonly date: Date,
    public readonly file: string,
    public readonly note = '',
  ) {}

  toJson(): Json {
    const j: Json = { d: toDartIso(this.date), f: this.file };
    // Dart: `if (note.isNotEmpty) 'n': note`.
    if (this.note.length > 0) j['n'] = this.note;
    return j;
  }

  static fromJson(j: Json): Moment {
    return new Moment(
      // Dart falls back to DateTime.now() on an unparseable date.
      parseDate((j['d'] as string | undefined) ?? '') ?? new Date(),
      typeof j['f'] === 'string' ? j['f'] : '',
      typeof j['n'] === 'string' ? j['n'] : '',
    );
  }
}
