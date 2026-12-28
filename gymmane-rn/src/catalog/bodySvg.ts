/** Body-map SVG path data, extracted from lib/catalog/body_svg.dart. */
import svg from './data/bodysvg.json';

interface BodySvg {
  viewW: number;
  viewH: number;
  base: string[];
  baseLite: string[];
  fills: Record<string, string[]>;
  hits: Record<string, string[]>;
}

export const bodySvg = svg as BodySvg;

/** Tappable regions for a muscle (falls back to the fill paths when there is no hit region). */
export function muscleHitPaths(muscle: string): string[] {
  const hit = bodySvg.hits[muscle];
  if (hit != null && hit.length > 0) return hit;
  return bodySvg.fills[muscle] ?? [];
}
