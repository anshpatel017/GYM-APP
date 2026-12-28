import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { kRadarAxes, radarLaggards, radarSets } from '../stats/muscleSets';
import { muscleLabel } from '../catalog/labels';
import { useT } from '../i18n/useT';
import { MuscleFigure, figureBox } from './MuscleFigure';
import type { LoggedSession } from '../models/workout';

/**
 * Muscle balance radar, ported from MuscleRadarCard in
 * lib/widgets/muscle_radar.dart: 12 axes of the last 30 days' sets, four grid
 * rings and spokes, the value polygon, and a ring of little body figures — one
 * per axis — that you can tap to read that muscle's count. The caption below
 * names the muscles you have been neglecting when nothing is picked.
 */
const RINGS = 4;
const SIDE = 300;
const GAP = 6;

export function MuscleRadar({ sessions }: { sessions: readonly LoggedSession[] }): React.JSX.Element {
  const c = useTheme();
  const t = useT();
  const [picked, setPicked] = useState<string | null>(null);

  const sets = radarSets(sessions);
  const n = kRadarAxes.length;
  const top = Math.max(0, ...kRadarAxes.map((id) => sets[id] ?? 0));
  const behind = radarLaggards(sets);

  const icon = SIDE * 0.165;
  const radius = SIDE / 2 - GAP - icon;
  const mid = SIDE / 2;

  const at = (i: number, r: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [mid + Math.cos(a) * r, mid + Math.sin(a) * r];
  };
  const poly = (pts: Array<[number, number]>): string =>
    pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  const values = kRadarAxes.map((id) => (top <= 0 ? 0 : Math.min(1, (sets[id] ?? 0) / top)));
  const pts = values.map((v, i) => at(i, radius * v));

  const caption =
    picked != null
      ? `${muscleLabel(picked, t)} · ${t('setCount', { n: Math.round(sets[picked] ?? 0) })}`
      : top <= 0
        ? t('radarEmpty')
        : behind.length === 0
          ? t('radarBalanced')
          : t('radarFocus', { list: behind.map((id) => muscleLabel(id, t)).join(', ') });

  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised }]}>
      <Text style={[styles.title, { color: c.text }]}>{t('radarTitle')}</Text>
      <Text style={[styles.hint, { color: c.textSecondary }]}>{t('radarHint')}</Text>

      <View style={{ width: SIDE, height: SIDE, alignSelf: 'center', marginTop: 10 }}>
        <Svg width={SIDE} height={SIDE}>
          {Array.from({ length: RINGS }, (_, k) => (
            <Polygon
              key={`ring${k}`}
              points={poly(kRadarAxes.map((_, i) => at(i, (radius * (k + 1)) / RINGS)))}
              fill="none"
              stroke={c.border}
              strokeWidth={1}
            />
          ))}
          {kRadarAxes.map((_, i) => {
            const [x, y] = at(i, radius);
            return <Line key={`spoke${i}`} x1={mid} y1={mid} x2={x} y2={y} stroke={c.border} strokeWidth={1} />;
          })}
          {top > 0 ? (
            <>
              <Polygon
                points={poly(pts)}
                fill={c.accent}
                fillOpacity={0.22}
                stroke={c.accent}
                strokeWidth={2}
                strokeLinejoin="round"
              />
              {pts.map(([x, y], i) => {
                const on = kRadarAxes[i] === picked;
                return <Circle key={`dot${i}`} cx={x} cy={y} r={on ? 5 : 3} fill={on ? c.text : c.accent} />;
              })}
            </>
          ) : null}
        </Svg>

        {/* Dart _figure: each silhouette sits just outside the ring, pushed out
            by half its own drawn size along the axis. */}
        {kRadarAxes.map((id, i) => {
          const box = figureBox(id);
          if (box == null) return null;
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
          const [cl, ct, cr] = box.crop as [number, number, number, number];
          const [bl, bt, br, bb] = box.content as [number, number, number, number];
          const k = icon / (cr - cl);
          const reach = radius + GAP + (Math.abs(Math.cos(a)) * (br - bl) + Math.abs(Math.sin(a)) * (bb - bt)) * k / 2;
          const on = id === picked;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={`${muscleLabel(id, t)} · ${t('setCount', { n: Math.round(sets[id] ?? 0) })}`}
              accessibilityState={{ selected: on }}
              onPress={() => setPicked(on ? null : id)}
              style={{
                position: 'absolute',
                left: mid + Math.cos(a) * reach - ((bl + br) / 2 - cl) * k,
                top: mid + Math.sin(a) * reach - ((bt + bb) / 2 - ct) * k,
                width: icon,
                height: icon,
                transform: [{ scale: on ? 1.14 : 1 }],
              }}
            >
              <MuscleFigure muscle={id} size={icon} />
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.caption, { color: picked != null ? c.text : c.textSecondary }]}>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, paddingTop: 20, paddingBottom: 18, paddingHorizontal: 18 },
  title: { fontSize: 21, fontWeight: '800' },
  hint: { fontSize: 13, fontWeight: '500', marginTop: 4 },
  caption: { fontSize: 13, fontWeight: '600', textAlign: 'center', marginTop: 6 },
});
