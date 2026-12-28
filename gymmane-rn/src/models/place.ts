/** Ported from lib/models/place.dart */
import type { Json } from './json';

export class GymPlace {
  constructor(
    public readonly id: string,
    public readonly name: string,
    public readonly equipment: Set<string>,
    public readonly plates: Map<number, number> = new Map(),
    public readonly bar: number | null = null,
  ) {}

  toJson(): Json {
    const j: Json = { id: this.id, n: this.name, e: [...this.equipment] };
    if (this.plates.size) {
      const p: Json = {};
      // Dart keys the plate map by k.toString(); JS stringifies the same way.
      for (const [k, v] of this.plates) p[String(k)] = v;
      j['p'] = p;
    }
    if (this.bar != null) j['b'] = this.bar;
    return j;
  }

  static fromJson(j: Json): GymPlace {
    const plates = new Map<number, number>();
    for (const [k, v] of Object.entries((j['p'] as Json) ?? {})) {
      plates.set(Number.parseFloat(k), Math.trunc(v as number));
    }
    const equipment = new Set(
      (((j['e'] as unknown[]) ?? []) as unknown[]).filter((s): s is string => typeof s === 'string'),
    );
    return new GymPlace(
      (j['id'] as string | undefined) ?? '',
      (j['n'] as string | undefined) ?? '',
      equipment,
      plates,
      j['b'] == null ? null : (j['b'] as number),
    );
  }
}
