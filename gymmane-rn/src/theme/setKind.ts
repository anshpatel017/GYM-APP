import { SetKind } from '../models/workout';
import { type GymColors } from './tokens';

/** Port of setKindColor in lib/widgets/set_kind.dart. */
export function setKindColor(c: GymColors, kind: SetKind): string {
  switch (kind) {
    case SetKind.warmup:
      return c.warn;
    case SetKind.drop:
      return c.info;
    case SetKind.failure:
      return c.danger;
    case SetKind.restPause:
      return c.brass;
    default:
      return c.text;
  }
}

/** Port of setKindTag: the one- or two-letter badge suffix ('' for a normal set). */
export function setKindTag(kind: SetKind): string {
  switch (kind) {
    case SetKind.warmup:
      return 'W';
    case SetKind.drop:
      return 'D';
    case SetKind.failure:
      return 'F';
    case SetKind.restPause:
      return 'RP';
    default:
      return '';
  }
}

/** Port of setKindLabel's key side, so callers can translate it. */
export const SET_KIND_KEY: Record<number, string> = {
  [SetKind.normal]: 'setTypeNormal',
  [SetKind.warmup]: 'setTypeWarmup',
  [SetKind.drop]: 'setTypeDrop',
  [SetKind.failure]: 'setTypeFailure',
  [SetKind.restPause]: 'setTypeRestPause',
};
