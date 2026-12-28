import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { streak, weeklyTarget } from '../../state/selectors';
import {
  heatmapWeekDate,
  heatmapWeeksFor,
  setsThisWeek,
  volumeThisWeekKg,
} from '../../stats/stats';
import { routineOn, routinesOn, pendingRoutinesOn, routineTitle, routinesByLastDone } from '../../state/routineLogic';
import { photoDue, photoIntervalLabel } from '../../stats/photos';
import { daysDoneThisWeek, goalPct, isDayDone, prsThisWeek, todayIndex } from '../../stats/stats';
import { sentenceCase, titleCase } from '../../utils/format';
import { GoalRing } from '../../components/GoalRing';
import type { GymData } from '../../persistence/gymData';
import { suggestedFocus } from '../../stats/focus';
import { exercisesForMuscles } from '../../catalog/library';
import { Units } from '../../utils/units';
import { useT, useLocale } from '../../i18n/useT';
import { longDate, weekdayInitial, weekdayName } from '../../utils/dates';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { ExerciseArt } from '../../components/ExerciseArt';
import { RollingText } from '../../components/RollingText';
import { Entrance } from '../../components/Entrance';
import { Ph } from '../../icons/Ph';
import { NotesPeek, RoutinesPeek, ToolsPeek } from '../../components/FolderPeek';
import { Heatmap } from '../../components/Heatmap';
import { DaySheet } from '../../components/DaySheet';

/**
 * Home, ported from lib/screens/home_screen.dart: the greeting bar, the hero
 * card (today's routine, else the suggested focus), the week strip, this
 * week's numbers, the routine rail, the activity map and the recommended rail.
 * Each optional block honours its Settings toggle, as Flutter's build() does.
 */
/** Dart kHeatmapDays / 7: twelve weeks of columns on Home. */
const HOME_HEATMAP_WEEKS = 12;

export function HomeScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [day, setDay] = useState<Date | null>(null);

  const sessions = data?.collections.sessions ?? [];
  const weekStartDay = data?.settings.weekStartDay ?? 1;
  // Dart heatmapWeeks: kHeatmapDays (84) / 7 = twelve whole weeks on Home,
  // ending with this week's remaining days left blank. Counting back 84 days
  // from today instead would start the grid on a different weekday every day
  // and put the month labels in the wrong columns.
  const heat = useMemo(
    () => heatmapWeeksFor(HOME_HEATMAP_WEEKS, weekStartDay, sessions, []),
    [sessions, weekStartDay],
  );
  const focus = useMemo(() => (data == null ? null : suggestedFocus(data)), [data]);
  if (data == null || focus == null) return null;

  const s = data.settings;
  const units = new Units(data.settings);
  const today = new Date();
  const routine = routineOn(data, today);
  const isRoutine = routine != null && routine.exerciseIds.length > 0;
  const todays = routinesOn(data, today);
  const done = isRoutine && pendingRoutinesOn(data, today).length === 0;
  const routines = routinesByLastDone(data.collections.routines, sessions).filter(
    (r) => r.exerciseIds.length > 0,
  );
  const recommended = useMemo(
    () => exercisesForMuscles(data, focus.muscles).slice(0, 8),
    [data, focus],
  );

  const heroTitle = isRoutine ? routineTitle(routine, t('newRoutineName')) : t(focus.titleKey);
  const heroSub = done
    ? t('routineDoneToday')
    : isRoutine
      ? [
          t('exerciseCount', { n: routine.exerciseIds.length }),
          todays.length > 1 ? t('routineOfDay', { n: todays.indexOf(routine) + 1, total: todays.length }) : null,
        ]
          .filter((x) => x != null)
          .join(' · ')
      : sessions.length > 0
        ? `${focus.habit ? t('habitFocus', { day: weekdayName(today.getDay() === 0 ? 7 : today.getDay(), locale) }) : t(focus.subtitleKey ?? '')} · ${t('exerciseCount', { n: recommended.length })}`
        : t('firstSessionHint');

  const startHero = (): void => {
    if (isRoutine) store.getState().startRoutineSession(routine.id);
    else store.getState().startWorkout();
  };

  return (
    <View style={{ flex: 1 }}>
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: 150 }}
    >
      {/* ------------------------------------------------------- top bar */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.kicker, { color: c.textTertiary }]}>{t('today').toUpperCase()}</Text>
          <Text numberOfLines={1} style={[styles.hello, { color: c.text }]}>
            {longDate(today, locale)}
          </Text>
        </View>
        {/* Dart _topBar: a streak chip that taps through to Progress. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('streakCaps')}
          onPress={() => store.getState().goProgress()}
          style={[styles.streakChip, { backgroundColor: c.bgRaised, borderColor: c.border }]}
        >
          <Ph name="fire" weight="fill" size={14} color={c.accent} />
          <Text style={[styles.streakText, { color: c.text }]}>{streak(data)}</Text>
        </Pressable>
      </View>

      {/* ----------------------------------------------------- hero card */}
      {s.showFocus || isRoutine ? (
        <Entrance index={0}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={heroTitle}
            onPress={startHero}
            style={[styles.hero, { backgroundColor: c.bgRaised }]}
          >
            {/* Dart's hero decoration: two soft circles bleeding off the card,
                and the runner at 60% down the right-hand side. */}
            <View pointerEvents="none" style={[styles.heroBlobA, { backgroundColor: c.accentSoft }]} />
            <View pointerEvents="none" style={[styles.heroBlobB, { backgroundColor: c.emberSoft }]} />
            <Image
              source={require('../../../assets/img/runner.png')}
              style={styles.heroRunner}
              resizeMode="contain"
            />
            <View>
              <Text style={[styles.heroKicker, { color: c.brass }]}>
                {isRoutine ? t('todaysRoutine') : t('todaysFocus')}
              </Text>
              <Text numberOfLines={1} style={[styles.heroTitle, { color: c.text }]}>
                {heroTitle}
              </Text>
              <Text numberOfLines={2} style={[styles.heroSub, { color: c.textSecondary }]}>
                {heroSub}
              </Text>
            </View>
            {/* Dart's hero ends in a full-width PrimaryButton, 52 high. */}
            <View style={[styles.heroBtn, { backgroundColor: done ? c.bgRaised2 : c.text }]}>
              <Ph name="play" weight="fill" size={15} color={done ? c.textSecondary : c.bg} />
              <Text style={[styles.heroBtnText, { color: done ? c.textSecondary : c.bg }]}>
                {sentenceCase(t(done ? 'trainAgain' : 'startWorkout'))}
              </Text>
            </View>
          </Pressable>
        </Entrance>
      ) : null}

      {/* ---------------------------------------------------- week strip */}
      <Entrance index={1}>
        <WeekStrip data={data} c={c} locale={locale} />
      </Entrance>

      {/* Dart _photoNudge: once the interval is up, a row through to Moments. */}
      {photoDue(data) ? (
        <Entrance index={2}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('photoDueNow')}
            onPress={() => store.getState().goMoments()}
            style={[styles.photoNudge, { backgroundColor: c.bgRaised }]}
          >
            <Ph name="camera" size={19} color={c.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.photoTitle, { color: c.text }]}>{t('photoDueNow')}</Text>
              <Text style={[styles.photoSub, { color: c.textSecondary }]}>
                {photoIntervalLabel(s.photoIntervalDays, t)}
              </Text>
            </View>
            <Ph name="caretRight" weight="bold" size={14} color={c.textTertiary} />
          </Pressable>
        </Entrance>
      ) : null}

      {/* ----------------------------------------------- this week stats */}
      {s.showWeekStats ? (
        <Entrance index={2}>
          <Heading c={c} label={t('thisWeek')} />
          {/* Dart _weekStats: one card — volume, sets and PRs, then the goal
              ring with the days you have trained. */}
          <View style={[styles.weekStats, { backgroundColor: c.bgRaised }]}>
            <View style={{ flex: 1, flexDirection: 'row' }}>
              {(
                [
                  [t('volume'), units.volumeValue(volumeThisWeekKg(sessions, s.weekStartDay)), units.volumeUnit],
                  [t('statSets'), String(setsThisWeek(sessions, s.weekStartDay)), ''],
                  [t('prs'), String(prsThisWeek(data)), ''],
                ] as Array<[string, string, string]>
              ).map(([label, value, unit]) => (
                <View key={label} style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.statLabel, { color: c.textTertiary }]}>{label.toUpperCase()}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
                    <RollingText value={value} fontSize={22} style={{ ...styles.statValue, color: c.text }} />
                    {unit.length > 0 ? (
                      <Text style={[styles.statUnit, { color: c.textTertiary }]}>{unit}</Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('weeklyGoal')}
              onPress={() => store.getState().goProgress()}
              style={{ alignItems: 'center' }}
            >
              <GoalRing pct={goalPct(data)} size={44} />
              <Text style={[styles.goalDays, { color: c.textSecondary }]}>
                {t('goalDaysShort', { done: daysDoneThisWeek(data), target: weeklyTarget(data) })}
              </Text>
            </Pressable>
          </View>
        </Entrance>
      ) : null}

      {/* -------------------------------------------------- routine rail */}
      {s.showRoutineRow && routines.length > 0 ? (
        <Entrance index={3}>
          <Heading c={c} label={t('routines')} onMore={() => store.getState().goRoutines()} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {routines.map((r) => (
              <Pressable
                key={r.id}
                accessibilityRole="button"
                accessibilityLabel={routineTitle(r, t('newRoutineName'))}
                onPress={() => store.getState().startRoutineSession(r.id)}
                style={[styles.railCard, { backgroundColor: c.bgRaised, borderColor: c.border }]}
              >
                <Text numberOfLines={2} style={[styles.railName, { color: c.text }]}>
                  {routineTitle(r, t('newRoutineName'))}
                </Text>
                <Text style={[styles.railSub, { color: c.textTertiary }]}>
                  {t('exerciseCount', { n: r.exerciseIds.length })}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </Entrance>
      ) : null}

      {/* ------------------------------------------------------- activity */}
      <Entrance index={4}>
        <Heading c={c} label={t('activityLabel')} onMore={() => store.getState().goProgress()} />
        <View style={[styles.heatCard, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
          <Heatmap
            levels={heat}
            firstDay={heatmapWeekDate(0, weekStartDay, HOME_HEATMAP_WEEKS)}
            labels={s.heatmapLabels}
            cell={13}
            onTapDay={(i) => setDay(heatmapWeekDate(i, weekStartDay, HOME_HEATMAP_WEEKS))}
          />
        </View>
      </Entrance>

      {/* --------------------------------------------------- folder row */}
      <Entrance index={6}>
        <View style={styles.folders}>
          <Folder
            c={c}
            title={t('routines')}
            detail={t('routineCount', { n: data.collections.routines.length })}
            hue={c.brass}
            peek={<RoutinesPeek />}
            onPress={() => store.getState().goRoutines()}
          />
          <Folder
            c={c}
            title={t('tools')}
            detail={t('calculatorsInside')}
            hue={c.info}
            peek={<ToolsPeek />}
            onPress={() => store.getState().goTools()}
          />
          <Folder
            c={c}
            title={t('journal')}
            detail={t('noteCount', { n: data.collections.notes.length })}
            hue={c.sage}
            peek={<NotesPeek />}
            onPress={() => store.getState().goNotes()}
          />
        </View>
      </Entrance>

      {/* ---------------------------------------------- recommended rail */}
      {s.showRecommended && recommended.length > 0 ? (
        <Entrance index={5}>
          <Heading c={c} label={t('recommended')} onMore={() => store.getState().goExercises()} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {recommended.map((ex) => (
              <Pressable
                key={ex.id}
                accessibilityRole="button"
                accessibilityLabel={ex.name}
                onPress={() => store.getState().openExercise(ex.id)}
                style={[styles.recCard, { backgroundColor: c.bgRaised, borderColor: c.border }]}
              >
                <ExerciseArt slug={ex.art} size={74} radius={14} bordered={false} />
                <Text numberOfLines={2} style={[styles.recName, { color: c.text }]}>
                  {localizedExerciseName(ex.id, locale, ex.name)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </Entrance>
      ) : null}
    </ScrollView>

      {/* A sheet inside the scroller lays out in the page flow and opens
          below the fold, so it is a sibling of it. */}
      {day != null ? <DaySheet day={day} onClose={() => setDay(null)} /> : null}
    </View>
  );
}

/** Dart HomeFolder: a tabbed card that opens one of the side screens. */
function Folder({
  c,
  title,
  detail,
  hue,
  peek,
  onPress,
}: {
  c: GymColors;
  title: string;
  detail: string;
  hue: string;
  /** Dart HomeFolder's `peek`: a glimpse of what is inside. */
  peek: React.ReactNode;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}`}
      onPress={onPress}
      style={{ flex: 1 }}
    >
      {/* the little tab that makes it read as a folder */}
      <View style={[styles.folderTab, { backgroundColor: hue }]} />
      <View style={[styles.folder, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
        <View style={styles.peek}>{peek}</View>
        <Text numberOfLines={1} style={[styles.folderTitle, { color: c.text }]}>
          {title}
        </Text>
        <Text numberOfLines={1} style={[styles.folderDetail, { color: c.textSecondary }]}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

function Heading({
  c,
  label,
  onMore,
}: {
  c: GymColors;
  label: string;
  onMore?: () => void;
}): React.JSX.Element {
  return (
    <View style={styles.heading}>
      {/* Dart _heading: 19px in the body colour, de-shouted — not a tiny label. */}
      <Text style={[styles.headingText, { color: c.text }]}>{titleCase(label)}</Text>
      {onMore != null ? (
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onMore} hitSlop={8}>
          <Ph name="caretRight" size={14} color={c.textTertiary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Dart _weekCard: the seven days of this week, ticked where you trained. */
function WeekStrip({
  data,
  c,
  locale,
}: {
  data: Parameters<typeof suggestedFocus>[0];
  c: GymColors;
  locale: string;
}): React.JSX.Element {
  const start = data.settings.weekStartDay;
  const now = new Date();
  const todayWd = now.getDay() === 0 ? 7 : now.getDay();
  const keys = new Set(
    data.collections.sessions.map((s) => `${s.date.getFullYear()}-${s.date.getMonth()}-${s.date.getDate()}`),
  );
  const days = Array.from({ length: 7 }, (_, i) => {
    const wd = ((start - 1 + i) % 7) + 1;
    const delta = wd - todayWd;
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + delta);
    return { wd, date: d, done: keys.has(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`) };
  });

  const today = todayIndex(start);
  return (
    <View style={[styles.week, { borderColor: c.border }]}>
      {days.map(({ wd }, i) => {
        const isToday = i === today;
        const isFuture = i > today;
        const done = isDayDone(data as GymData, i);
        return (
          <Pressable
            key={wd}
            accessibilityRole="button"
            accessibilityLabel={weekdayInitial(wd, locale)}
            accessibilityState={{ selected: done }}
            disabled={isFuture}
            onPress={() => store.getState().toggleCheckin(i)}
            style={[styles.weekDay, { opacity: isFuture ? 0.5 : 1 }]}
          >
            <Text style={[styles.weekInitial, { color: isToday ? c.text : c.textTertiary }]}>
              {weekdayInitial(wd, locale)}
            </Text>
            {/* Dart: a 32px circle, ember when the day is done, ringed today. */}
            <View
              style={[
                styles.weekDot,
                {
                  backgroundColor: done ? c.ember : c.bgRaised2,
                  borderWidth: isToday && !done ? 2 : 0,
                  borderColor: c.ember,
                },
              ]}
            >
              {done ? <Ph name="check" weight="bold" size={13} color={c.onEmber} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  photoNudge: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 16, marginTop: 12 },
  photoTitle: { fontSize: 14.5, fontWeight: '500' },
  photoSub: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  hello: { fontSize: 21, fontWeight: '800', marginTop: 2 },
  streakChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 100, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 8 },
  streakText: { fontSize: 14, fontWeight: '800' },
  heroBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, height: 52, borderRadius: 26, marginTop: 20 },
  heroBtnText: { fontSize: 15, fontWeight: '800' },
  // Dart's hero stacks: kicker, title, subtitle, then the full-width button.
  hero: {
    overflow: 'hidden',
    marginHorizontal: 20,
    marginTop: 18,
    borderRadius: 26,
    padding: 18,
  },
  heroBlobA: { position: 'absolute', left: -52, top: 34, width: 176, height: 176, borderRadius: 88 },
  heroBlobB: { position: 'absolute', left: 150, top: -44, width: 92, height: 92, borderRadius: 46 },
  heroRunner: { position: 'absolute', right: 4, top: 12, height: 86, width: 55, opacity: 0.6 },
  heroKicker: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2 },
  heroTitle: { fontSize: 20, fontWeight: '800', marginTop: 6 },
  heroSub: { fontSize: 12.5, fontWeight: '500', lineHeight: 17, marginTop: 3 },
  heroPlay: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginLeft: 14 },
  // Dart _weekCard: one rounded strip holding seven day columns.
  week: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
  },
  weekDay: { flex: 1, alignItems: 'center' },
  weekInitial: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  weekDot: { width: 32, height: 32, borderRadius: 16, marginTop: 9, alignItems: 'center', justifyContent: 'center' },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 30,
    marginBottom: 14,
  },
  headingText: { fontSize: 19, fontWeight: '700' },
  // Dart wraps the Heatmap in a SoftCard, so it reads as its own panel.
  heatCard: {
    marginHorizontal: 20,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 18,
    paddingBottom: 16,
    paddingHorizontal: 18,
  },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, paddingHorizontal: 20 },
  stat: { flexGrow: 1, minWidth: 90, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 13 },
  weekStats: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginTop: 10, borderRadius: 22, padding: 18 },
  statUnit: { fontSize: 11, fontWeight: '700', marginLeft: 2, marginBottom: 3 },
  goalDays: { fontSize: 11, fontWeight: '700', marginTop: 7 },
  statLabel: { fontSize: 9.5, fontWeight: '700', letterSpacing: 0.8 },
  statValue: { fontSize: 20, fontWeight: '800', marginTop: 3 },
  folders: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, marginTop: 6 },
  folderTab: { width: 42, height: 8, borderTopLeftRadius: 6, borderTopRightRadius: 6, marginLeft: 12, opacity: 0.9 },
  folder: { height: 128, borderRadius: 18, borderTopLeftRadius: 6, borderWidth: StyleSheet.hairlineWidth, padding: 13, overflow: 'hidden' },
  peek: { flex: 1, marginHorizontal: -4 },
  folderTitle: { fontSize: 14, fontWeight: '800' },
  folderDetail: { fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  rail: { gap: 10, paddingHorizontal: 20 },
  railCard: {
    width: 142,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    justifyContent: 'space-between',
    minHeight: 86,
  },
  railName: { fontSize: 14.5, fontWeight: '700' },
  railSub: { fontSize: 11.5, fontWeight: '500', marginTop: 6 },
  recCard: {
    width: 108,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    alignItems: 'center',
  },
  recName: { fontSize: 12, fontWeight: '600', marginTop: 8, textAlign: 'center' },
});
