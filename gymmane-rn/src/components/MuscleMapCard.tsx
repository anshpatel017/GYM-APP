import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT } from '../i18n/useT';
import { BodyMap } from './BodyMap';
import { SegToggle } from './prefs';
import { muscleHeatOver, muscleSetsOver, neglectedMuscles } from '../stats/muscleSets';
import { muscleRecovery, overallRecovery } from '../stats/stats';
import { kExerciseById } from '../catalog/exercises';
import { muscleLabel } from '../catalog/labels';
import { heatColor } from '../theme/heat';

const EMPTY: ReadonlySet<string> = new Set();

function secondaryOf(id: string): string[] {
  return [...(kExerciseById.get(id)?.secondary ?? [])];
}

/**
 * The muscle map on Progress, ported from _recoveryCard / the 7D-30D-Recovery
 * block in lib/screens/progress_screen.dart. 7D and 30D shade by how many
 * working sets each muscle got against its target; Recovery shades by how far
 * each muscle has healed since it was last worked.
 */
export function MuscleMapCard(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();
  const [days, setDays] = useState(7);
  const [focus, setFocus] = useState<string | null>(null);

  const sessions = data?.collections.sessions ?? [];
  const heat = useMemo(() => (days === 0 ? {} : muscleHeatOver(sessions, days)), [sessions, days]);
  const recovery = useMemo(
    () => (days === 0 ? muscleRecovery(sessions, secondaryOf) : {}),
    [sessions, days],
  );
  const overall = useMemo(
    () => (days === 0 ? overallRecovery(sessions, secondaryOf) : 0),
    [sessions, days],
  );
  const sets = useMemo(
    () => (days === 0 ? {} : muscleSetsOver(sessions, days)),
    [sessions, days],
  );
  const behind = useMemo(
    () => (days === 0 ? [] : neglectedMuscles(sessions, days)),
    [sessions, days],
  );
  if (data == null) return null;

  // Dart stillRecovering: the muscles furthest from fresh, worst first.
  const tired = Object.entries(recovery)
    .filter(([, v]) => v < 0.75)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3);

  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
      <View style={styles.head}>
        <Text style={[styles.label, { color: c.textTertiary }]}>{t('muscleMap')}</Text>
        <SegToggle
          value={String(days)}
          onPick={(v) => setDays(Number.parseInt(v, 10))}
          options={[
            { key: '7', label: t('days7') },
            { key: '30', label: t('days30') },
            { key: '0', label: t('recoveryTab') },
          ]}
        />
      </View>

      <View style={{ marginTop: 16 }}>
        {/* Dart taps a muscle to read what it got; tapping it again clears. */}
        <BodyMap
          selected={focus == null ? EMPTY : new Set([focus])}
          onToggle={(id) => setFocus((cur) => (cur === id ? null : id))}
          {...(days === 0 ? { recovery } : { heat })}
        />
      </View>

      {days === 0 ? (
        <View style={styles.readout}>
          <Text style={[styles.overall, { color: c.text }]}>{overall}%</Text>
          <Text numberOfLines={2} style={[styles.tired, { color: c.textSecondary }]}>
            {tired.length === 0
              ? ''
              : tired.map(([m, v]) => `${muscleLabel(m, t)} ${Math.round(v * 100)}%`).join('  ·  ')}
          </Text>
        </View>
      ) : (
        /* Dart's line under the map: what the tapped muscle got, else a
           nudge about the muscles falling behind. */
        <View style={styles.hintRow}>
          {focus != null ? (
            <>
              <View style={[styles.dot, { backgroundColor: heatColor(c, heat[focus] ?? 0) }]} />
              <View style={{ width: 8 }} />
              <Text style={[styles.focusName, { color: c.text }]}>{muscleLabel(focus, t)}</Text>
              <View style={{ width: 8 }} />
              <Text numberOfLines={1} style={[styles.hint, { color: c.textSecondary, flex: 1 }]}>
                {`${t('setCount', { n: Math.round(sets[focus] ?? 0) })} · ${t('ofTarget', {
                  pct: Math.round((heat[focus] ?? 0) * 100),
                })}`}
              </Text>
            </>
          ) : (
            <Text numberOfLines={2} style={[styles.hint, { color: c.textSecondary }]}>
              {Object.keys(sets).length === 0
                ? t('muscleMapEmpty')
                : behind.length === 0
                  ? t('muscleMapHint')
                  : t('muscleMapBehind', { names: behind.map((m) => muscleLabel(m, t)).join(' · ') })}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hintRow: { flexDirection: 'row', alignItems: 'center', minHeight: 36, marginTop: 14 },
  hint: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  focusName: { fontSize: 13, fontWeight: '600' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 16, marginTop: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { fontSize: 10, fontWeight: '600', letterSpacing: 0.9 },
  readout: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16 },
  overall: { fontSize: 26, fontWeight: '800' },
  tired: { fontSize: 11.5, fontWeight: '600', flex: 1, lineHeight: 16 },
});
