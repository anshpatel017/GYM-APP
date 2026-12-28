/**
 * Body-map / heatmap colours, ported from lib/widgets/body_map.dart
 * (idleMuscle, kHeatRamps*, heatRamp, heatLevelColor, heatColor, recoveryColor).
 */
import type { GymColors } from './tokens';
import { heatLevel } from '../stats/stats';

export const kHeatTones = ['ember', 'green', 'blue', 'mono'] as const;
export const heatLevels = 4;

export const kHeatRampsDark: Record<string, string[]> = {
  ember: ['#7A4028', '#B4632C', '#E38B3A', '#FFC168'],
  green: ['#1B4B2C', '#2C7A44', '#3FA95C', '#63D67F'],
  blue: ['#1E3A5C', '#2C5E96', '#3D86C9', '#6EB4F0'],
  mono: ['#3A3A3A', '#5E5E5E', '#8C8C8C', '#D8D8D8'],
};

export const kHeatRampsLight: Record<string, string[]> = {
  ember: ['#D9B48A', '#C07A3C', '#9E4A24', '#6E2A16'],
  green: ['#BBD9BE', '#7FB88A', '#488C58', '#255E32'],
  blue: ['#BACFE8', '#7EA5D2', '#3F74AE', '#1F4876'],
  mono: ['#CFC8BC', '#9C958A', '#6B655C', '#3A352F'],
};

function rgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return [0, 0, 0];
  return [parseInt(m[1] as string, 16), parseInt(m[2] as string, 16), parseInt(m[3] as string, 16)];
}
const hex2 = (n: number): string => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');

/** Dart Color.lerp(a, b, t). */
export function lerpColor(a: string, b: string, t: number): string {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  const k = Math.min(1, Math.max(0, t));
  return `#${hex2(ar + (br - ar) * k)}${hex2(ag + (bg - ag) * k)}${hex2(ab + (bb - ab) * k)}`;
}

/** Dart: bg.computeLuminance() < 0.5 */
export function isDarkPalette(c: GymColors): boolean {
  const [r, g, b] = rgb(c.bg);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.5;
}

/** Dart idleMuscle: lerp(bgRaised2, textSecondary, 0.32). */
export function idleMuscle(c: GymColors): string {
  return lerpColor(c.bgRaised2, c.textSecondary, 0.32);
}

export function heatRamp(c: GymColors, tone: string): string[] {
  const table = isDarkPalette(c) ? kHeatRampsDark : kHeatRampsLight;
  return table[tone] ?? (table['ember'] as string[]);
}

export function heatLevelColor(c: GymColors, level: number, tone = 'ember'): string {
  if (level <= 0) return idleMuscle(c);
  const ramp = heatRamp(c, tone);
  return ramp[Math.min(Math.max(level - 1, 0), heatLevels - 1)] as string;
}

export function heatColor(c: GymColors, v: number, tone = 'ember'): string {
  return heatLevelColor(c, heatLevel(v), tone);
}

/** Dart recoveryColor: danger → warn → (idle→sage 0.62) as v goes 0 → 1. */
export function recoveryColor(c: GymColors, v: number): string {
  const fresh = lerpColor(idleMuscle(c), c.sage, 0.62);
  if (v < 0.5) return lerpColor(c.danger, c.warn, v / 0.5);
  return lerpColor(c.warn, fresh, (v - 0.5) / 0.5);
}
