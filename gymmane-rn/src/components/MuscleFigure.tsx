import React from 'react';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import figures from '../catalog/data/muscleFigures.json';
import { bodySvg } from '../catalog/bodySvg';
import { kRadarMerged } from '../stats/muscleSets';
import { useTheme } from '../theme/ThemeProvider';
import { lerpColor } from '../theme/heat';

interface Box {
  crop: number[];
  content: number[];
  half: number[];
}
const BOXES = figures as Record<string, Box>;

/** The per-muscle crop and tight content box, precomputed from the body paths. */
export function figureBox(muscle: string): Box | null {
  return BOXES[muscle] ?? null;
}

/**
 * One little body silhouette with a single muscle lit, ported from
 * MuscleFigurePainter in lib/widgets/muscle_radar.dart: the shared body paths
 * clipped to the front or back half and cropped to that muscle's own box.
 */
export function MuscleFigure({ muscle, size }: { muscle: string; size: number }): React.JSX.Element | null {
  const c = useTheme();
  const box = figureBox(muscle);
  if (box == null) return null;

  const [cl, ct, cr] = box.crop as [number, number, number, number];
  const [hl, ht, hr, hb] = box.half as [number, number, number, number];
  const k = size / (cr - cl);

  // Dart picks the skin tone off the background's luminance.
  const dark = isDark(c.bg);
  const skin = dark ? '#E4E1DC' : '#B9B1A8';
  const rest = lerpColor(skin, c.bgRaised, 0.22);
  const lit = new Set([muscle, kRadarMerged[muscle]].filter((m): m is string => m != null));
  const clipId = `fig-${muscle}`;

  return (
    <Svg width={size} height={size}>
      <Defs>
        <ClipPath id={clipId}>
          <Rect x={hl} y={ht} width={hr - hl} height={hb - ht} />
        </ClipPath>
      </Defs>
      {/* scale then translate, the order Dart's canvas uses */}
      <G transform={`scale(${k}) translate(${-cl} ${-ct})`}>
        <G clipPath={`url(#${clipId})`}>
          {[...bodySvg.base, ...bodySvg.baseLite].map((d, i) => (
            <Path key={`b${i}`} d={d} fill={skin} />
          ))}
          {Object.entries(bodySvg.fills).map(([id, paths]) =>
            paths.map((d, i) => (
              <Path key={`${id}${i}`} d={d} fill={lit.has(id) ? c.accent : rest} />
            )),
          )}
        </G>
      </G>
    </Svg>
  );
}

/** Dart Color.computeLuminance() < 0.5, close enough from the hex. */
function isDark(hex: string): boolean {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return true;
  const [r, g, b] = [1, 2, 3].map((i) => parseInt(m[i] as string, 16) / 255) as [number, number, number];
  const lin = (v: number): number => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) < 0.5;
}
