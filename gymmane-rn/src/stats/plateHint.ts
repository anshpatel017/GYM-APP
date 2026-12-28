import { type GymData } from '../persistence/gymData';
import { Units } from '../utils/units';
import { fmt, round1 } from '../utils/num';
import { defaultPlateSteps, platesPerSide } from '../utils/calculators';

/** Dart plateStockKg: the active place's plate stock, when it has one. */
export function plateStockKg(data: GymData): Map<number, number> | null {
  const id = data.settings.activePlaceId;
  if (id === '') return null;
  const place = data.collections.places.find((p) => p.id === id);
  if (place == null || place.plates.size === 0) return null;
  return place.plates;
}

/** Dart defaultBar: the active place's bar, else 45 lb / 20 kg — in display units. */
export function defaultBar(data: GymData): number {
  const u = new Units(data.settings);
  const id = data.settings.activePlaceId;
  const place = id === '' ? undefined : data.collections.places.find((p) => p.id === id);
  const placeBar = place?.bar;
  if (placeBar != null) return round1(u.toDisplayWeight(placeBar));
  return u.isLb ? 45 : 20;
}

/** Dart barFor: a per-exercise bar overrides the default. Display units. */
export function barFor(data: GymData, id: string, equipment = 'Barbell'): number {
  const kg = data.settings.exerciseBar[id];
  const u = new Units(data.settings);
  if (kg != null) return round1(u.toDisplayWeight(kg));
  return equipment === 'Barbell' ? defaultBar(data) : 0;
}

/** Dart hasOwnBar. */
export function hasOwnBar(data: GymData, id: string): boolean {
  return Object.prototype.hasOwnProperty.call(data.settings.exerciseBar, id);
}

/** The plate steps to load from: the place's stock descending, else the defaults. */
export function plateSteps(data: GymData): number[] {
  const u = new Units(data.settings);
  const stock = plateStockKg(data);
  if (stock == null) return defaultPlateSteps(u.isLb);
  return [...stock.keys()].map((k) => round1(u.toDisplayWeight(k))).sort((a, b) => b - a);
}

/**
 * Dart plateHint: "20×2 · 10 · 2.5" per side, or null when there is nothing to
 * load (not a barbell, or the target is at or below the bar).
 */
export function plateHint(
  data: GymData,
  equipment: string,
  weightKg: number,
  id = '',
): string | null {
  if (equipment !== 'Barbell' && !hasOwnBar(data, id)) return null;
  const u = new Units(data.settings);
  const bar = barFor(data, id, equipment);
  const target = round1(u.toDisplayWeight(weightKg));
  if (target <= bar) return null;
  const parts = platesPerSide(target, bar, plateSteps(data));
  if (parts.length === 0) return null;
  return parts.map((p) => (p.count === 1 ? fmt(p.weight) : `${fmt(p.weight)}×${p.count}`)).join(' · ');
}
