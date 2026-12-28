/** Ported from lib/models/profile.dart */
import { parseDate, toDartIso } from '../utils/dates';
import type { Json } from './json';

export const kDefaultName = 'InlitX';
export const kDefaultHandle = 'inlitx';

export class Profile {
  constructor(
    public name: string = kDefaultName,
    public sex: string = 'male',
    public age = 28,
    public heightCm = 175,
    public weightKg = 75,
    public activity = 1.55,
    public weeklyGoal = 4,
    public photo = '',
    public handle = '',
    public badge = 'blue',
    public banner = '',
    public since: Date | null = null,
  ) {}

  toJson(): Json {
    const j: Json = {
      name: this.name,
      sex: this.sex,
      age: this.age,
      h: this.heightCm,
      w: this.weightKg,
      act: this.activity,
      goal: this.weeklyGoal,
    };
    if (this.photo.length) j['photo'] = this.photo;
    if (this.handle.length) j['handle'] = this.handle;
    j['badge'] = this.badge;
    if (this.banner.length) j['banner'] = this.banner;
    if (this.since != null) j['since'] = toDartIso(this.since);
    return j;
  }

  static fromJson(j: Json): Profile {
    return new Profile(
      (j['name'] as string | undefined) ?? kDefaultName,
      (j['sex'] as string | undefined) ?? 'male',
      j['age'] == null ? 28 : Math.trunc(j['age'] as number),
      j['h'] == null ? 175 : (j['h'] as number),
      j['w'] == null ? 75 : (j['w'] as number),
      j['act'] == null ? 1.55 : (j['act'] as number),
      j['goal'] == null ? 4 : Math.trunc(j['goal'] as number),
      (j['photo'] as string | undefined) ?? '',
      (j['handle'] as string | undefined) ?? '',
      (j['badge'] as string | undefined) ?? 'blue',
      (j['banner'] as string | undefined) ?? '',
      parseDate((j['since'] as string | undefined) ?? ''),
    );
  }
}
