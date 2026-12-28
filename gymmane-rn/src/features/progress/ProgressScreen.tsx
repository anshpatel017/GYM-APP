import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { heatRamp } from '../../theme/heat';
import { Units } from '../../utils/units';
import { recordLabel, shortDate } from '../../utils/format';
import { weekdayInitial } from '../../utils/dates';
import { MEASURE_LABELS, Measures, latestMeasure, measureNameKey, trackedMeasures } from '../../utils/measures';
import {
  bodyweightSeries,
  daysDoneThisWeek,
  heatmapWeekDate,
  heatmapWeeksFor,
  latestBodyweight,
  personalRecords,
  todayIndex,
  totalMinutes,
  totalHours,
  totalSets,
  trackedExercises,
  volumeChartPoints,
  volume30dKg,
  volumeChangePct,
  weekStartDate,
} from '../../stats/stats';
import { weeklyTarget, streak } from '../../state/selectors';
import { useT, useLocale, type TFunction } from '../../i18n/useT';
import { type ProgressEntry } from '../../models/progressShot';
import { comparePair, compareDays, timelineAsc, trackSpots } from '../../stats/compare';
import { AddShotSlot, PhotoTrack, ShotThumb } from '../../components/PhotoTrack';
import { RollingText } from '../../components/RollingText';
import { MuscleRadar } from '../../components/MuscleRadar';
import { MuscleMapCard } from '../../components/MuscleMapCard';
import { ShareSheet } from './ShareSheet';
import { HeatToneSheet } from './HeatToneSheet';
import { Heatmap } from '../../components/Heatmap';
import { SetupCard } from './SetupCard';
import { setupMissing } from '../../stats/setup';
import { daysUntilPhoto } from '../../stats/photos';
import { DaySheet } from '../../components/DaySheet';
import { Ph } from '../../icons/Ph';
import { StrengthCard } from '../../components/StrengthCard';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import type { GymData } from '../../persistence/gymData';

/** Dart kHeatmapDays / 7: the Progress map is the same twelve weeks as Home. */
const HEATMAP_WEEKS = 12;

/**
 * Progress, ported from lib/screens/progress_screen.dart. The page is a
 * stack of blocks twelve pixels apart, in Dart's order: the checklist while
 * you have logged nothing, the two hero tiles, the activity map, the
 * all-time totals, the body map, the radar, then whichever of this week,
 * strength, records, timeline and measurements have something to show.
 */
export function ProgressScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [sharing, setSharing] = useState(false);
  const [tone, setTone] = useState(false);
  const [day, setDay] = useState<Date | null>(null);

  const sessions = data?.collections.sessions ?? [];
  const weekStartDay = data?.settings.weekStartDay ?? 1;
  const points = useMemo(() => volumeChartPoints(sessions), [sessions]);
  const heat = useMemo(
    () => heatmapWeeksFor(HEATMAP_WEEKS, weekStartDay, sessions, []),
    [sessions, weekStartDay],
  );
  const prs = useMemo(() => personalRecords(sessions).slice(0, 8), [sessions]);
  const tracked = useMemo(() => trackedExercises(sessions), [sessions]);
  const change = useMemo(() => volumeChangePct(sessions), [sessions]);
  const bwEntries = data?.collections.bodyweight ?? [];
  const bw = useMemo(() => latestBodyweight(bwEntries), [bwEntries]);
  const bwSeries = useMemo(() => bodyweightSeries(bwEntries), [bwEntries]);
  if (data == null) return null;

  const units = new Units(data.settings);
  const m = new Measures(data.settings);
  const target = weeklyTarget(data);
  const photoLeft = daysUntilPhoto(data);
  const hours = totalHours(sessions);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 110 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[styles.title, { color: c.text, flex: 1 }]}>{t('progressTitle')}</Text>
        {/* Dart progress_screen.dart puts a share action beside the title. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('share')}
          onPress={() => setSharing(true)}
          style={[styles.shareBtn, { backgroundColor: c.bgRaised }]}
        >
          <Ph name="shareNetwork" size={17} color={c.text} />
        </Pressable>
      </View>

      <View style={{ height: 20 }} />

      {/* Dart: the checklist leads the page while you have logged nothing. */}
      {sessions.length === 0 ? (
        <>
          <SetupCard />
          <Gap />
        </>
      ) : null}

      {/* Dart _heroRow: 30-day volume and the latest bodyweight, each with a spark. */}
      <View style={styles.row}>
        <Tile
          c={c}
          label={t('tileVolume30')}
          value={units.volumeValue(volume30dKg(sessions))}
          unit={units.volumeUnit}
          badge={change == null ? null : <Delta c={c} pct={change} />}
          chart={
            sessions.length === 0 ? (
              <View style={{ height: 40 }} />
            ) : (
              <VolumeChart points={points} c={c} height={40} />
            )
          }
        />
        <View style={{ width: 12 }} />
        {bw == null ? (
          <Tile
            c={c}
            label={t('weightLabel')}
            value="—"
            note={t('tileAddWeight')}
            onPress={() => store.getState().goMeasures()}
          />
        ) : (
          <Tile
            c={c}
            label={t('weightLabel')}
            value={units.weightValue(bw.kg)}
            unit={units.units}
            note={shortDate(bw.date, locale)}
            chart={
              bwSeries.length < 2 ? (
                <View style={{ height: 40 }} />
              ) : (
                <VolumeChart points={bwSeries} c={c} height={40} />
              )
            }
            onPress={() => store.getState().goMeasures()}
          />
        )}
      </View>

      <Gap />

      {/* Dart _consistency: the map, the tone picker and the streak line. */}
      <View style={[styles.card, { backgroundColor: c.bgRaised }]}>
        <View style={styles.cardHead}>
          <Text style={[styles.cardLabel, { color: c.textTertiary, flex: 1 }]}>
            {t('consistency')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('heatToneTitle')}
            onPress={() => setTone(true)}
            hitSlop={8}
            style={styles.toneRow}
          >
            {heatRamp(c, data.settings.heatTone)
              .slice(1)
              .map((tint, i) => (
                <View key={i} style={[styles.toneDot, { backgroundColor: tint }]} />
              ))}
            <View style={{ width: 7 }} />
            <Ph name="caretDown" size={11} color={c.textTertiary} />
          </Pressable>
        </View>
        <View style={{ height: 14 }} />
        <Heatmap
          levels={heat}
          firstDay={heatmapWeekDate(0, weekStartDay, HEATMAP_WEEKS)}
          labels={data.settings.heatmapLabels}
          onTapDay={(i) => setDay(heatmapWeekDate(i, weekStartDay, HEATMAP_WEEKS))}
        />
        <View style={{ height: 14 }} />
        <View style={styles.cardHead}>
          <Ph name="fire" weight="fill" size={14} color={c.accent} />
          <View style={{ width: 7 }} />
          <Text style={[styles.streakText, { color: c.text, flex: 1 }]}>
            {t('streakDays', { n: streak(data) })}
          </Text>
          <Text style={[styles.goalText, { color: c.textTertiary }]}>
            {t('weekOfGoal', { n: daysDoneThisWeek(data), goal: target })}
          </Text>
        </View>
      </View>

      <Gap />

      {/* Dart _totals: three all-time tiles, not this week's numbers. */}
      <View style={styles.row}>
        <Tile c={c} label={t('allTimeSessions')} value={String(sessions.length)} />
        <View style={{ width: 12 }} />
        <Tile c={c} label={t('allTimeSets')} value={String(totalSets(sessions))} />
        <View style={{ width: 12 }} />
        <Tile
          c={c}
          label={t('allTimeTime')}
          value={hours >= 1 ? String(hours) : String(totalMinutes(sessions))}
          unit={hours >= 1 ? t('unitHours') : 'min'}
        />
      </View>

      <Gap />
      <MuscleMapCard />

      {/* Dart: the radar card carries its own title and only shows once you
          have logged something. */}
      {sessions.length > 0 ? (
        <>
          <Gap />
          <MuscleRadar sessions={sessions} />
        </>
      ) : null}

      {/* Dart _blocks, in its order, each gated on having something to show. */}
      {sessions.length > 0 ? (
        <>
          <Gap />
          <ThisWeekCard c={c} data={data} />
        </>
      ) : null}

      {tracked.length > 0 ? (
        <>
          <Gap />
          <StrengthCard />
        </>
      ) : null}

      {prs.length > 0 ? (
        <>
          <Gap />
          <View style={[styles.card, { backgroundColor: c.bgRaised }]}>
            <Text style={[styles.cardLabel, { color: c.textTertiary }]}>
              {t('personalRecords')}
            </Text>
            {prs.map((r) => (
              <View key={r.id} style={[styles.prRow, { borderBottomColor: c.border }]}>
                <Text style={[styles.prName, { color: c.text, flex: 1 }]} numberOfLines={1}>
                  {localizedExerciseName(r.id, locale, r.name)}
                </Text>
                <Text style={[styles.prValue, { color: c.accent }]}>{recordLabel(r, units)}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {/* Dart's card has three states: the hint when nothing is shot, one
          thumb beside an empty slot when there is a single entry, and the
          before/after pair over a dated rail once there are two. RN only ever
          drew the hint -- a leftover from when it had no photos to show.
          It stays reachable in every state, rather than hiding behind photos,
          which is the one thing kept from that era. */}
      <Gap />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('timeline')}
        onPress={() => store.getState().goTimeline()}
        style={[styles.card, styles.outlined, { backgroundColor: c.bgRaised, borderColor: c.border }]}
      >
        <View style={styles.cardHead}>
          <View style={[styles.cardIcon, { backgroundColor: c.accentSoft }]}>
            <Ph name="clockCounterClockwise" weight="bold" size={16} color={c.accent} />
          </View>
          <View style={{ width: 11 }} />
          <Text style={[styles.cardTitle, { color: c.text, flex: 1 }]}>{t('timeline')}</Text>
          {photoLeft != null ? (
            <Text style={[styles.navNote, { color: photoLeft <= 0 ? c.accent : c.textTertiary }]}>
              {photoLeft <= 0 ? t('photoDueNow') : t('photoNextIn', { n: photoLeft })}
            </Text>
          ) : null}
          <Ph name="caretRight" size={15} color={c.textTertiary} />
        </View>
        <View style={{ height: 16 }} />
        <TimelineBody c={c} t={t} locale={locale} shots={data.collections.shots} />
      </Pressable>

      {/* Dart _measuresCard: only once there is a measurement to show. */}
      {data.collections.measures.length > 0 ? (
        <>
          <Gap />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('measures')}
            onPress={() => store.getState().goMeasures()}
            style={[styles.card, styles.outlined, { backgroundColor: c.bgRaised, borderColor: c.border }]}
          >
            <View style={styles.cardHead}>
              <Text style={[styles.cardTitle, { color: c.text, flex: 1 }]}>{t('measures')}</Text>
              <Ph name="caretRight" size={15} color={c.textTertiary} />
            </View>
            <View style={{ height: 12 }} />
            <View style={styles.chipWrap}>
              {trackedMeasures(data.collections.measures)
                .slice(0, 6)
                .map((key) => {
                  const latest = latestMeasure(data.collections.measures, key);
                  if (latest == null) return null;
                  return (
                    <View key={key} style={[styles.measureChip, { backgroundColor: c.bgRaised2 }]}>
                      <Text style={[styles.measureKey, { color: c.textTertiary }]}>
                        {t(measureNameKey(key)) === measureNameKey(key)
                          ? (MEASURE_LABELS[key] ?? key)
                          : t(measureNameKey(key))}
                      </Text>
                      <Text style={[styles.measureValue, { color: c.text }]}>
                        {m.measureLabel(key, latest.value)}
                      </Text>
                    </View>
                  );
                })}
            </View>
          </Pressable>
        </>
      ) : null}

      {/* Dart: once you have logged something, the checklist moves to the
          foot and stays while any step is still open. */}
      {sessions.length > 0 && setupMissing(data).length > 0 ? (
        <>
          <Gap />
          <SetupCard />
        </>
      ) : null}

    </ScrollView>

      {/* The sheets are siblings of the scroller, not children of it: inside
          it they lay out in the page flow and open below the fold. */}
      {sharing ? <ShareSheet onClose={() => setSharing(false)} /> : null}
      {tone ? <HeatToneSheet onClose={() => setTone(false)} /> : null}
      {day != null ? <DaySheet day={day} onClose={() => setDay(null)} /> : null}
    </View>
  );
}

/** Dart puts a SizedBox(height: 12) between every block on this page. */
function Gap(): React.JSX.Element {
  return <View style={{ height: 12 }} />;
}

/**
 * Dart _tile: a rounded panel with a small-caps label, a big value with an
 * optional unit beside it, an optional note and an optional chart.
 */
function Tile({
  c,
  label,
  value,
  unit = '',
  note,
  chart,
  badge,
  onPress,
}: {
  c: GymColors;
  label: string;
  value: string;
  unit?: string;
  note?: string;
  chart?: React.ReactNode;
  badge?: React.ReactNode;
  onPress?: () => void;
}): React.JSX.Element {
  const inner = (
    <>
      <View style={styles.cardHead}>
        <Text numberOfLines={1} style={[styles.cardLabel, { color: c.textTertiary, flex: 1 }]}>
          {label.toUpperCase()}
        </Text>
        {badge}
      </View>
      <View style={{ height: 10 }} />
      <View style={styles.tileValueRow}>
        <RollingText value={value} fontSize={28} style={{ ...styles.tileValue, color: c.text }} />
        {unit.length > 0 ? (
          <Text style={[styles.tileUnit, { color: c.textSecondary }]}>{unit}</Text>
        ) : null}
      </View>
      {note != null ? (
        <Text numberOfLines={1} style={[styles.tileNote, { color: c.textTertiary }]}>
          {note}
        </Text>
      ) : null}
      {chart != null ? <View style={{ marginTop: 12 }}>{chart}</View> : null}
    </>
  );
  if (onPress == null) {
    return <View style={[styles.tile, { backgroundColor: c.bgRaised }]}>{inner}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.tile, { backgroundColor: c.bgRaised }]}
    >
      {inner}
    </Pressable>
  );
}

/** Dart _delta: the 30-day swing, shown beside the volume label. */
function Delta({ c, pct }: { c: GymColors; pct: number }): React.JSX.Element {
  const up = pct >= 0;
  const color = up ? c.sage : c.accent;
  return (
    <View style={styles.toneRow}>
      <Ph name={up ? 'trendUp' : 'trendDown'} weight="bold" size={11} color={color} />
      <View style={{ width: 3 }} />
      <Text style={[styles.deltaText, { color }]}>{`${Math.abs(pct)}%`}</Text>
    </View>
  );
}

/** Dart _thisWeek: one bar per day of this week, counting sets. */
function ThisWeekCard({ c, data }: { c: GymColors; data: GymData }): React.JSX.Element {
  const t = useT();
  const locale = useLocale();
  const start = weekStartDate(data.settings.weekStartDay);
  const sets = new Array<number>(7).fill(0);
  for (const session of data.collections.sessions) {
    const day = new Date(session.date.getFullYear(), session.date.getMonth(), session.date.getDate());
    const i = Math.round((day.getTime() - start.getTime()) / 86400000);
    if (i >= 0 && i < 7) sets[i] = (sets[i] ?? 0) + session.setCount;
  }
  const top = sets.reduce((mx, v) => (v > mx ? v : mx), 0);
  const at = todayIndex(data.settings.weekStartDay);
  const total = sets.reduce((a, b) => a + b, 0);

  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised }]}>
      <View style={styles.cardHead}>
        <Text style={[styles.cardLabel, { color: c.textTertiary, flex: 1 }]}>
          {t('thisWeekTitle').toUpperCase()}
        </Text>
        <Text style={[styles.weekTotal, { color: c.textSecondary }]}>
          {t('setsThisWeek', { n: total })}
        </Text>
      </View>
      <View style={{ height: 18 }} />
      <View style={styles.weekBars}>
        {sets.map((n, i) => (
          <View key={i} style={styles.weekCol}>
            <Text style={[styles.weekCount, { color: i === at ? c.text : c.textSecondary }]}>
              {n > 0 ? String(n) : ''}
            </Text>
            <View
              style={{
                width: 16,
                height: top <= 0 ? 4 : Math.max(4, (n / top) * 56),
                borderRadius: 8,
                marginTop: 6,
                backgroundColor: n > 0 ? c.accent : c.bgRaised2,
              }}
            />
            <Text style={[styles.weekDay, { color: i === at ? c.text : c.textTertiary }]}>
              {weekdayInitial(dartWeekdayAt(data.settings.weekStartDay, i), locale)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Dart weekdayAt: the Dart weekday (1..7) sitting in column i. */
function dartWeekdayAt(weekStartDay: number, i: number): number {
  return ((weekStartDay - 1 + i) % 7) + 1;
}

function VolumeChart({
  points,
  c,
  height = 90,
}: {
  points: number[];
  c: GymColors;
  height?: number;
}): React.JSX.Element {
  const W = 320;
  const H = height;
  const max = Math.max(...points, 1);
  const x = (i: number): number => (points.length <= 1 ? 0 : (i / (points.length - 1)) * W);
  const y = (v: number): number => H - (v / max) * H;
  const line = points.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L ${W} ${H} L 0 ${H} Z`;
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <Path d={area} fill={c.accentSoft} />
      <Path d={line} fill="none" stroke={c.accent} strokeWidth={2} />
    </Svg>
  );
}


/**
 * Dart's timeline card body: the hint, a lone shot, or the pair on its rail.
 *
 * The rail needs its width as a number for the SVG, so the middle column is
 * measured rather than flexed into place.
 */
function TimelineBody({
  c,
  t,
  locale,
  shots,
}: {
  c: GymColors;
  t: TFunction;
  locale: string;
  shots: readonly ProgressEntry[];
}): React.JSX.Element {
  const [railWidth, setRailWidth] = useState(0);
  const asc = timelineAsc(shots);
  const last = asc.length === 0 ? null : (asc[asc.length - 1] as ProgressEntry);
  const pair = comparePair(shots, null, null);

  if (last == null) {
    return <Text style={[styles.cardHint, { color: c.textSecondary }]}>{t('timelineHint')}</Text>;
  }

  const from = pair?.from ?? last;
  const rail = (
    <View style={{ flex: 1, marginHorizontal: 12 }} onLayout={(e) => setRailWidth(e.nativeEvent.layout.width)}>
      {railWidth > 0 ? (
        pair == null ? (
          <PhotoTrack spots={[0]} open width={railWidth} />
        ) : (
          <PhotoTrack
            spots={trackSpots(asc.map((e) => e.date), pair.from.date, pair.to.date)}
            label={t('daysApart', { n: compareDays(pair) })}
            width={railWidth}
          />
        )
      ) : null}
    </View>
  );

  return (
    <>
      <View style={styles.trackRow}>
        <ShotThumb entry={from} />
        {rail}
        {pair == null ? <AddShotSlot c={c} /> : <ShotThumb entry={pair.to} />}
      </View>

      {/* Dart's caption row: the dates under each shot, and between them
          either the count or the nudge to shoot a second one. */}
      <View style={[styles.trackRow, { marginTop: 10 }]}>
        <Text style={[styles.trackDate, { color: c.textTertiary }]}>
          {shortDate(from.date, locale)}
        </Text>
        <Text style={[styles.trackNote, { color: c.textTertiary }]} numberOfLines={2}>
          {pair == null ? t('compareNeedTwo') : t('photoCount', { n: shots.length })}
        </Text>
        <Text style={[styles.trackDate, { color: c.textTertiary }]}>
          {pair == null ? '' : shortDate(pair.to.date, locale)}
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  trackRow: { flexDirection: 'row', alignItems: 'center' },
  trackDate: { width: 66, textAlign: 'center', fontSize: 11, fontWeight: '600' },
  trackNote: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '500', marginHorizontal: 12 },
  // Dart: AppTheme.f(27, w800) beside a 38px circle holding a 17px glyph.
  title: { fontSize: 27, fontWeight: '800' },
  shareBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  // Dart _tile / SoftCard: radius 22, padding fromLTRB(18, 16, 18, 16).
  card: { borderRadius: 22, paddingTop: 16, paddingBottom: 16, paddingHorizontal: 18 },
  outlined: { borderWidth: StyleSheet.hairlineWidth },
  tile: { flex: 1, borderRadius: 22, paddingTop: 16, paddingBottom: 16, paddingHorizontal: 18 },
  cardHead: { flexDirection: 'row', alignItems: 'center' },
  cardLabel: { fontSize: 10, fontWeight: '600', letterSpacing: 0.9 },
  cardTitle: { fontSize: 14, fontWeight: '600', letterSpacing: 1 },
  cardHint: { fontSize: 13, fontWeight: '700', lineHeight: 19.5 },
  cardIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  tileValueRow: { flexDirection: 'row', alignItems: 'flex-end' },
  tileValue: { fontSize: 28, fontWeight: '800' },
  tileUnit: { fontSize: 13, fontWeight: '500', marginLeft: 5, marginBottom: 3 },
  tileNote: { fontSize: 11.5, fontWeight: '500', marginTop: 4 },
  deltaText: { fontSize: 11, fontWeight: '700' },
  toneRow: { flexDirection: 'row', alignItems: 'center' },
  toneDot: { width: 9, height: 9, borderRadius: 3, marginLeft: 3 },
  streakText: { fontSize: 12.5, fontWeight: '600' },
  goalText: { fontSize: 12, fontWeight: '500' },
  weekTotal: { fontSize: 11.5, fontWeight: '600' },
  weekBars: { flexDirection: 'row', alignItems: 'flex-end', height: 92 },
  weekCol: { flex: 1, alignItems: 'center' },
  weekCount: { fontSize: 11, fontWeight: '700' },
  weekDay: { fontSize: 10, fontWeight: '700', marginTop: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  measureChip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12 },
  measureKey: { fontSize: 9.5, fontWeight: '700', letterSpacing: 0.8 },
  measureValue: { fontSize: 13.5, fontWeight: '800', marginTop: 2 },
  navNote: { fontSize: 11.5, fontWeight: '600', marginRight: 8 },
  prRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  prName: { fontSize: 15, fontWeight: '700' },
  prValue: { fontSize: 15, fontWeight: '800' },
});
