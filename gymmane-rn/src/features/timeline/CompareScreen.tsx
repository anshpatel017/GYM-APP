import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { Card, RoundAction, ScreenHeader, SectionLabel } from '../../components/kit';
import { SegToggle } from '../../components/prefs';
import { Ph } from '../../icons/Ph';
import { ShareSheet } from '../progress/ShareSheet';
import { mediaPathFor } from '../../platform/mediaStore';
import { type ProgressEntry } from '../../models/progressShot';
import {
  comparePair,
  compareDays,
  compareWeightDelta,
  posesWithBoth,
  shotFileFor,
  timelineAsc,
} from '../../stats/compare';
import { Units } from '../../utils/units';
import { fmt } from '../../utils/num';
import { shortDate, shortDateYear } from '../../utils/dates';
import { MEASURE_LABELS, Measures, measureHistory, measureNameKey, trackedMeasures } from '../../utils/measures';
import { useLocale, useT, type TFunction } from '../../i18n/useT';

const POSE_KEY: Record<string, string> = { front: 'poseFront', side: 'poseSide', back: 'poseBack' };

/**
 * Then vs now, ported from lib/screens/compare_screen.dart: two shots of the
 * same pose side by side, how far apart they were taken, the bodyweight
 * change, and a date pill row for each side.
 *
 * Until the media store landed (F6) this screen could not show a photo at
 * all, so it stood in with a measurements table. Flutter has no such table
 * anywhere; it is kept below Dart's own content as an addition rather than
 * dropped, and is marked as such.
 */
export function CompareScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const fromId = useStore((s) => s.compareFromId);
  const toId = useStore((s) => s.compareToId);
  const pose = useStore((s) => s.comparePose);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [sharing, setSharing] = React.useState(false);
  if (data == null) return null;

  const shots = data.collections.shots;
  const pair = comparePair(shots, fromId, toId);
  const poses = posesWithBoth(pair);
  // Dart: the toggle only drives the shot when the chosen pose is in the pair.
  const shown = poses.includes(pose) ? pose : (poses[0] ?? null);
  const entries = timelineAsc(shots);

  const units = new Units(data.settings);
  const delta = compareWeightDelta(pair, (kg) => units.toDisplayWeight(kg));

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 140 }}
      >
        <View style={{ paddingHorizontal: 20 }}>
          {/* Dart: showShareSheet(context, initial: ShareKind.compare). */}
          <ScreenHeader
            title={t('compare')}
            subtitle={pair == null ? t('compareNeedTwo') : undefined}
            onBack={() => store.getState().popRoute('timeline')}
            right={
              pair == null ? undefined : (
                <RoundAction label={t('share')} onPress={() => setSharing(true)}>
                  <Ph name="shareNetwork" size={16} color={c.text} />
                </RoundAction>
              )
            }
          />
        </View>

        {pair == null ? (
          <View style={{ paddingHorizontal: 20 }}>
            <Card style={{ paddingVertical: 20, marginTop: 10 }}>
              <Text style={[styles.empty, { color: c.textTertiary }]}>{t('compareNeedTwo')}</Text>
            </Card>
          </View>
        ) : (
          <>
            {/* Dart: the pose toggle only appears when more than one pose was
                shot on both days. */}
            {poses.length > 1 ? (
              <View style={{ paddingHorizontal: 20, paddingTop: 6 }}>
                <SegToggle
                  options={poses.map((p) => ({ key: p, label: t(POSE_KEY[p] ?? 'posePhoto') }))}
                  value={shown ?? poses[0] ?? 'front'}
                  onPick={(p) => store.getState().setComparePose(p)}
                />
              </View>
            ) : null}

            <View style={styles.shots}>
              <Shot c={c} entry={pair.from} pose={shown} locale={locale} />
              <View style={{ width: 10 }} />
              <Shot c={c} entry={pair.to} pose={shown} locale={locale} />
            </View>

            <View style={styles.summary}>
              <Text style={[styles.days, { color: c.text }]}>
                {t('daysApart', { n: compareDays(pair) })}
              </Text>
              {delta != null ? (
                <Text
                  style={[
                    styles.delta,
                    { color: delta === 0 ? c.textSecondary : c.accent },
                  ]}
                >
                  {delta > 0 ? '+' : ''}
                  {fmt(delta)} {units.units}
                </Text>
              ) : null}
            </View>

            {/* Dart _picker, twice: the first row tints in textSecondary for
                "from", the second in accent for "to". */}
            <PillRow
              c={c}
              entries={entries}
              selectedId={pair.from.id}
              tint={c.textSecondary}
              locale={locale}
              onPick={(id) => store.getState().setCompareFrom(id)}
            />
            <PillRow
              c={c}
              entries={entries}
              selectedId={pair.to.id}
              tint={c.accent}
              locale={locale}
              onPick={(id) => store.getState().setCompareTo(id)}
            />
          </>
        )}

        <Numbers data={data} c={c} t={t} />
      </ScrollView>

      {sharing ? <ShareSheet initial="compare" onClose={() => setSharing(false)} /> : null}
    </View>
  );
}

/** Dart _shot: the photo in a rounded frame, the date under it. */
function Shot({
  c,
  entry,
  pose,
  locale,
}: {
  c: GymColors;
  entry: ProgressEntry;
  pose: string | null;
  locale: string;
}): React.JSX.Element {
  const file = shotFileFor(entry, pose);
  const uri = file == null ? null : mediaPathFor(file);
  const [failed, setFailed] = React.useState(false);
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.frame, { backgroundColor: c.bgRaised2, borderColor: c.border }]}>
        {uri == null || failed ? (
          // Dart's errorBuilder shows the same placeholder as a missing shot,
          // so a file that has gone away does not leave a blank frame.
          <Ph name="image" size={22} color={c.textTertiary} />
        ) : (
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setFailed(true)}
          />
        )}
      </View>
      <Text style={[styles.shotDate, { color: c.textSecondary }]}>
        {shortDateYear(entry.date, locale)}
      </Text>
    </View>
  );
}

function PillRow({
  c,
  entries,
  selectedId,
  tint,
  locale,
  onPick,
}: {
  c: GymColors;
  entries: readonly ProgressEntry[];
  selectedId: string;
  tint: string;
  locale: string;
  onPick: (id: string) => void;
}): React.JSX.Element {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.pillRow}
    >
      {entries.map((e) => {
        const on = e.id === selectedId;
        return (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={shortDate(e.date, locale)}
            onPress={() => onPick(e.id)}
            style={[
              styles.pill,
              { backgroundColor: on ? withAlpha(tint, 0.18) : c.bgRaised },
            ]}
          >
            <Text style={[styles.pillText, { color: on ? tint : c.textTertiary }]}>
              {shortDate(e.date, locale)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Dart's compare screen has no numbers table; this one is ours. */
function Numbers({
  data,
  c,
  t,
}: {
  data: NonNullable<ReturnType<typeof store.getState>['data']>;
  c: GymColors;
  t: TFunction;
}): React.JSX.Element | null {
  const units = new Units(data.settings);
  const m = new Measures(data.settings);
  const bw = [...data.collections.bodyweight].sort((a, b) => a.date.getTime() - b.date.getTime());
  const tracked = trackedMeasures(data.collections.measures);

  const rows: Array<{ label: string; then: string; now: string; delta: number }> = [];
  if (bw.length >= 2) {
    const first = bw[0] as (typeof bw)[number];
    const last = bw[bw.length - 1] as (typeof bw)[number];
    rows.push({
      label: t('equipBodyweight'),
      then: units.weightValue(first.kg),
      now: units.weightValue(last.kg),
      delta: Math.round((units.toDisplayWeight(last.kg) - units.toDisplayWeight(first.kg)) * 10) / 10,
    });
  }
  for (const key of tracked) {
    const hist = measureHistory(data.collections.measures, key); // newest first
    if (hist.length < 2) continue;
    const now = hist[0] as (typeof hist)[number];
    const then = hist[hist.length - 1] as (typeof hist)[number];
    rows.push({
      label:
        t(measureNameKey(key)) === measureNameKey(key)
          ? (MEASURE_LABELS[key] ?? key)
          : t(measureNameKey(key)),
      then: m.measureValue(key, then.value),
      now: m.measureValue(key, now.value),
      delta: Math.round((m.toDisplayMeasure(key, now.value) - m.toDisplayMeasure(key, then.value)) * 10) / 10,
    });
  }
  if (rows.length === 0) return null;

  return (
    <View style={{ paddingHorizontal: 20, marginTop: 18 }}>
      <SectionLabel>THEN → NOW</SectionLabel>
      <Card>
        <View style={[styles.head, { borderBottomColor: c.border }]}>
          <Text style={[styles.hCell, { color: c.textTertiary, flex: 1 }]} />
          <Text style={[styles.hCell, { color: c.textTertiary }]}>THEN</Text>
          <Text style={[styles.hCell, { color: c.textTertiary }]}>NOW</Text>
          <Text style={[styles.hCell, { color: c.textTertiary }]}>Δ</Text>
        </View>
        {rows.map((r, i) => (
          <View
            key={r.label}
            style={[
              styles.row,
              i === rows.length - 1
                ? null
                : { borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth },
            ]}
          >
            <Text style={[styles.label, { color: c.text, flex: 1 }]}>{r.label}</Text>
            <Text style={[styles.cell, { color: c.textSecondary }]}>{r.then}</Text>
            <Text style={[styles.cell, { color: c.text }]}>{r.now}</Text>
            <Text
              style={[
                styles.cell,
                { color: r.delta > 0 ? c.sage : r.delta < 0 ? c.accent : c.textTertiary },
              ]}
            >
              {r.delta > 0 ? '+' : ''}
              {fmt(r.delta)}
            </Text>
          </View>
        ))}
      </Card>
    </View>
  );
}

/** Dart's tint.withValues(alpha: 0.18) for the selected pill. */
function withAlpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return hex;
  return `rgba(${parseInt(m[1] as string, 16)}, ${parseInt(m[2] as string, 16)}, ${parseInt(m[3] as string, 16)}, ${a})`;
}

const styles = StyleSheet.create({
  empty: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  shots: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 16, height: 360 },
  // Dart: radius 18, a 1px border, clipped so the photo takes the corners.
  frame: { flex: 1, borderRadius: 18, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  shotDate: { marginTop: 8, fontSize: 11.5, fontWeight: '600', textAlign: 'center' },
  summary: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6 },
  days: { fontSize: 18, fontWeight: '700' },
  delta: { marginTop: 2, fontSize: 13, fontWeight: '600' },
  pillRow: { paddingHorizontal: 20, paddingVertical: 4 },
  pill: { height: 36, marginRight: 8, paddingHorizontal: 14, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 12, fontWeight: '700' },
  head: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  hCell: { width: 56, textAlign: 'right', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  label: { fontSize: 15, fontWeight: '700' },
  cell: { width: 56, textAlign: 'right', fontSize: 14, fontWeight: '700' },
});
