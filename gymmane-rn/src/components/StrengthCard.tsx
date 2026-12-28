import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT, useLocale } from '../i18n/useT';
import { trackedExercises, oneRmSeries } from '../stats/stats';
import { Units } from '../utils/units';
import { localizedExerciseName } from '../catalog/catalogI18n';
import { Ph } from '../icons/Ph';

/**
 * The estimated-1RM curve, ported from _StrengthCard in
 * lib/screens/progress_screen.dart. Tapping the name cycles through the
 * exercises you have logged with weight on two or more days.
 */
export function StrengthCard(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [pick, setPick] = useState<string | null>(null);

  const sessions = data?.collections.sessions ?? [];
  const tracked = useMemo(() => trackedExercises(sessions), [sessions]);
  const id = pick != null && tracked.some((e) => e.id === pick) ? pick : tracked[0]?.id;
  const series = useMemo(() => (id == null ? [] : oneRmSeries(sessions, id)), [sessions, id]);

  if (data == null || tracked.length === 0 || id == null || series.length < 2) return null;

  const units = new Units(data.settings);
  const first = series[0]!;
  const last = series[series.length - 1]!;
  const delta = last - first;
  const up = delta >= 0;
  const entry = tracked.find((e) => e.id === id) ?? tracked[0]!;
  const name = localizedExerciseName(entry.id, locale, entry.name);
  const pickable = tracked.length > 1;

  const cycle = (): void => {
    if (!pickable) return;
    const i = tracked.findIndex((e) => e.id === id);
    setPick(tracked[(i + 1) % tracked.length]!.id);
  };

  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
      <Text style={[styles.label, { color: c.textTertiary }]}>{t('strength1rm')}</Text>

      <Pressable
        accessibilityRole={pickable ? 'button' : undefined}
        accessibilityLabel={name}
        onPress={cycle}
        style={styles.head}
      >
        <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>
          {name}
        </Text>
        {pickable ? <Ph name="caretRight" size={14} color={c.textTertiary} /> : null}
      </Pressable>

      <View style={styles.values}>
        <Text style={[styles.value, { color: c.text }]}>{units.weightLabel(last)}</Text>
        <Text style={[styles.delta, { color: up ? c.sage : c.textSecondary }]}>
          {up ? '+' : ''}
          {units.weightValue(delta)}
        </Text>
      </View>

      <Curve values={series} color={up ? c.sage : c.textSecondary} soft={c.accentSoft} />
    </View>
  );
}

function Curve({
  values,
  color,
  soft,
}: {
  values: number[];
  color: string;
  soft: string;
}): React.JSX.Element {
  const W = 320;
  const H = 70;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number): number => (values.length <= 1 ? 0 : (i / (values.length - 1)) * W);
  const y = (v: number): number => H - ((v - min) / span) * (H - 8) - 4;
  const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ marginTop: 10 }}>
      <Path d={`${line} L ${W} ${H} L 0 ${H} Z`} fill={soft} />
      <Path d={line} fill="none" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 16, marginTop: 12 },
  label: { fontSize: 10, fontWeight: '600', letterSpacing: 0.9 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  name: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  values: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 6 },
  value: { fontSize: 24, fontWeight: '800' },
  delta: { fontSize: 13, fontWeight: '700' },
});
