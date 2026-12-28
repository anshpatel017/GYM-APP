import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { PrimaryButton } from '../../components/kit';
import { type GymColors } from '../../theme/tokens';
import { kMeasureKeys } from '../../models';
import { fmt } from '../../utils/num';
import { shortDateYear } from '../../utils/format';
import { MEASURE_LABELS, Measures, latestMeasure, measureHistory, measureNameKey } from '../../utils/measures';
import { useT } from '../../i18n/useT';
import { RulerPicker } from '../../components/RulerPicker';
import { Ph } from '../../icons/Ph';
import { Ic, SvgPathIcon } from '../../icons/Ic';

/** Measurements, ported from lib/screens/measures_screen.dart (ruler sheet → numeric editor). */
export function MeasuresScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const [editing, setEditing] = useState<string | null>(null);

  if (data == null) return null;
  const m = new Measures(data.settings);
  const measures = data.collections.measures;

  if (editing != null) {
    return <MeasureEditor measureKey={editing} onBack={() => setEditing(null)} c={c} topPad={insets.top + 12} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}
      >
        <View style={styles.header}>
          <Pressable onPress={() => store.getState().popRoute('progress')} hitSlop={10}>
            <SvgPathIcon paths={Ic.chevronLeft} size={16} color={c.text} />
          </Pressable>
        </View>
        <Text style={[styles.title, { color: c.text }]}>{t('measures')}</Text>
        <Text style={[styles.subtitle, { color: c.textSecondary }]}>
          {t('measureCount', { n: measures.length })}
        </Text>
        <Text style={[styles.hint, { color: c.textSecondary }]}>
          {t('measuresHint')}
        </Text>

        {kMeasureKeys.map((key) => {
          const latest = latestMeasure(measures, key);
          const change = m.change(measures, key);
          const series = m.series(measures, key);
          return (
            <Pressable
              key={key}
              onPress={() => setEditing(key)}
              style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowLabel, { color: c.textSecondary }]}>
                  {measureName(key, t).toUpperCase()}
                </Text>
                {latest == null ? (
                  <Text style={[styles.none, { color: c.textTertiary }]}>{t('measureNoneYet')}</Text>
                ) : (
                  <View style={styles.valueRow}>
                    <Text style={[styles.value, { color: c.text }]}>{m.measureValue(key, latest.value)}</Text>
                    <Text style={[styles.unit, { color: c.textSecondary }]}>{m.measureUnit(key)}</Text>
                    {change != null && change !== 0 ? (
                      <Text style={[styles.change, { color: change > 0 ? c.sage : c.accent }]}>
                        {change > 0 ? '+' : ''}
                        {fmt(change)}
                      </Text>
                    ) : null}
                  </View>
                )}
              </View>
              {series.length > 1 ? (
                <Sparkline values={series} c={c} />
              ) : (
                <Ph name="plusCircle" size={20} color={c.textTertiary} />
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Dart t.measureName(key), falling back to the English in the catalogue. */
function measureName(key: string, t: ReturnType<typeof useT>): string {
  const out = t(measureNameKey(key));
  return out === measureNameKey(key) ? (MEASURE_LABELS[key] ?? key) : out;
}

/** Per-measure ranges in cm, from _rangesCm in lib/screens/measures_screen.dart. */
const RANGES_CM: Record<string, [number, number, number]> = {
  neck: [20, 70, 38],
  shoulders: [70, 180, 115],
  chest: [60, 180, 100],
  arm: [15, 70, 34],
  forearm: [15, 50, 28],
  waist: [40, 180, 84],
  hips: [50, 180, 98],
  thigh: [30, 100, 56],
  calf: [20, 70, 38],
};

function step(m: Measures, key: string): number {
  if (m.isPercent(key)) return 0.5;
  return m.isInches ? 0.25 : 0.5;
}

function MeasureEditor({
  measureKey,
  onBack,
  c,
  topPad,
}: {
  measureKey: string;
  onBack: () => void;
  c: GymColors;
  topPad: number;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const t = useT();
  const [text, setText] = useState<string | null>(null);
  // seed the input from the latest value, once per key (hook runs before any early return)
  const seed = useMemo(() => {
    if (data == null) return '';
    const mm = new Measures(data.settings);
    const latest = latestMeasure(data.collections.measures, measureKey);
    const d = step(mm, measureKey) < 0.5 ? 2 : 1;
    if (latest != null) return mm.toDisplayMeasure(measureKey, latest.value).toFixed(d);
    const fallbackCm = RANGES_CM[measureKey]?.[2] ?? 50;
    const dflt = mm.isPercent(measureKey) ? 20 : mm.toDisplayMeasure(measureKey, fallbackCm);
    return (Math.round(dflt / step(mm, measureKey)) * step(mm, measureKey)).toFixed(d);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measureKey]);

  if (data == null) return null;
  const m = new Measures(data.settings);
  const measures = data.collections.measures;
  const history = measureHistory(measures, measureKey);
  const dec = step(m, measureKey) < 0.5 ? 2 : 1;
  const value = text ?? seed;
  const num = parseFloat(value);

  const rulerStep = step(m, measureKey);
  const rulerMajor = m.isPercent(measureKey) ? 10 : m.isInches ? 4 : 10;
  const snap = (v: number): number => Math.round(v / rulerStep) * rulerStep;
  const [loCm, hiCm] = RANGES_CM[measureKey] ?? [10, 200, 50];
  const rulerLo = m.isPercent(measureKey) ? 3 : snap(m.toDisplayMeasure(measureKey, loCm));
  const rulerHi = m.isPercent(measureKey) ? 60 : snap(m.toDisplayMeasure(measureKey, hiCm));

  const save = (): void => {
    if (!Number.isFinite(num) || num <= 0) return;
    store.getState().addMeasure(measureKey, num);
    onBack();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: topPad, paddingHorizontal: 20, paddingBottom: 140 }}>
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={10}>
            <SvgPathIcon paths={Ic.chevronLeft} size={16} color={c.text} />
          </Pressable>
        </View>
        <Text style={[styles.title, { color: c.text }]}>{measureName(measureKey, t)}</Text>

        <View style={styles.editRow}>
          <TextInput
            value={value}
            onChangeText={setText}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={c.textTertiary}
            style={[styles.input, { color: c.text, borderBottomColor: c.border }]}
          />
          <Text style={[styles.inputUnit, { color: c.textSecondary }]}>{m.measureUnit(measureKey)}</Text>
        </View>

        <RulerPicker
          value={Number.isFinite(num) && num > 0 ? num : rulerLo}
          min={rulerLo}
          max={rulerHi}
          step={rulerStep}
          majorEvery={rulerMajor}
          onChange={(v) => setText(v.toFixed(dec))}
        />

        {/* Dart: PrimaryButton(label: save, height: 54). */}
        <PrimaryButton label={t('save')} height={54} onPress={save} style={{ marginTop: 28 }} />

        {history.length > 0 ? (
          <>
            <Text style={[styles.historyLabel, { color: c.textSecondary }]}>{t('history')}</Text>
            {/* Dart takes six, and dates them with the year. */}
            {history.slice(0, 6).map((entry, i) => (
              <View key={`${entry.date.getTime()}-${i}`} style={[styles.histRow, { borderBottomColor: c.border }]}>
                <Text style={[styles.histDate, { color: c.textSecondary, flex: 1 }]}>{shortDateYear(entry.date)}</Text>
                <Text style={[styles.histValue, { color: c.text }]}>{m.measureLabel(entry.key, entry.value)}</Text>
                <Pressable
                  onPress={() => store.getState().deleteMeasure(entry)}
                  hitSlop={8}
                  style={{ marginLeft: 12 }}
                >
                  <Ph name="x" size={14} color={c.textTertiary} />
                </Pressable>
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Sparkline({ values, c }: { values: number[]; c: GymColors }): React.JSX.Element {
  const W = 100;
  const H = 38;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number): number => (values.length <= 1 ? 0 : (i / (values.length - 1)) * W);
  const y = (v: number): number => H - ((v - min) / span) * (H - 4) - 2;
  const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Path d={line} fill="none" stroke={c.accent} strokeWidth={2} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 24 },
  action: { fontSize: 15, fontWeight: '700' },
  title: { fontSize: 28, fontWeight: '800', marginTop: 8 },
  subtitle: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  hint: { fontSize: 13, lineHeight: 20, marginTop: 14, marginBottom: 6 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginTop: 12,
  },
  rowLabel: { fontSize: 12, fontWeight: '600', letterSpacing: 1 },
  none: { fontSize: 14, marginTop: 6 },
  valueRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 6 },
  value: { fontSize: 26, fontWeight: '700' },
  unit: { fontSize: 13, fontWeight: '600', marginLeft: 4, marginBottom: 3 },
  change: { fontSize: 13, fontWeight: '600', marginLeft: 10, marginBottom: 3 },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 28 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepSign: { fontSize: 20, fontWeight: '800' },
  input: { flex: 1, fontSize: 40, fontWeight: '800', textAlign: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  inputUnit: { fontSize: 16, fontWeight: '700' },
  historyLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 2, marginTop: 28 },
  histRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  histDate: { fontSize: 13 },
  histValue: { fontSize: 14, fontWeight: '600' },
});
