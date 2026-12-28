import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { exerciseHistory, exerciseRecord } from '../../stats/stats';
import { Units } from '../../utils/units';
import { recordDetail, recordLabel, setsSummary, shortDate, titleCase } from '../../utils/format';
import { useT, useLocale } from '../../i18n/useT';
import { localizedExerciseName, localizedExerciseSteps } from '../../catalog/catalogI18n';
import { equipmentLabel, muscleLabel } from '../../catalog/labels';
import { Ic, SvgPathIcon } from '../../icons/Ic';
import { ExerciseArt, hasArt } from '../../components/ExerciseArt';
import { GoalCard } from './GoalCard';
import { ChoiceRow, PrefRow, TinySwitch } from '../../components/prefs';
import { Ph } from '../../icons/Ph';
import { nextTargetLabel } from '../../stats/lastTime';
import {
  allExercises,
  alternativesHere,
  isArchived,
  isRepsOnly,
  modeOf,
  similarExercises,
  suggests,
  warmsUp,
} from '../../catalog/library';
import { durationLabel, fmt } from '../../utils/num';
import type { GymData } from '../../persistence/gymData';
import type { Exercise } from '../../models/exercise';
import { barFor, hasOwnBar } from '../../stats/plateHint';
import { ConfirmSheet, RoundAction } from '../../components/kit';
import { MergeSheet } from './MergeSheet';
import { StopwatchCard } from '../../components/StopwatchCard';
import { ExercisePreview } from '../../components/ExercisePreview';
import { showToast } from '../../components/Toast';
import { CreateExerciseSheet } from './CreateExerciseSheet';
import { SecondarySheet } from './SecondarySheet';
import { AddToRoutineSheet } from './AddToRoutineSheet';

/** The raw name of a merge target, for the confirm sheet's "moves to" line. */
function targetName(data: GymData, id: string): string {
  return allExercises(data).find((e) => e.id === id)?.name ?? '';
}

/** Exercise detail: steps, muscles, personal record + history from the ported stats. */
export function ExerciseDetailScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const id = useStore((s) => s.activeExerciseId);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [merging, setMerging] = useState(false);
  const [mergeTo, setMergeTo] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [editSecondary, setEditSecondary] = useState(false);
  const [addingToRoutine, setAddingToRoutine] = useState(false);
  if (data == null || id == null) return null;

  const ex = allExercises(data).find((e) => e.id === id);
  if (ex == null) return null;
  const exName = localizedExerciseName(ex.id, locale, ex.name);
  const exSteps = localizedExerciseSteps(ex.id, locale, ex.steps);

  const units = new Units(data.settings);
  const sessions = data.collections.sessions;
  const pr = exerciseRecord(sessions, id);
  const history = exerciseHistory(sessions, id);
  const fav = data.settings.favorites[id] === true;
  // Dart demoSize 'off' hides the drawing; demoLoop 'short' still animates here.
  const demoLive = data.settings.demoSize !== 'off';
  const archived = isArchived(data, id);
  const customRest = Object.prototype.hasOwnProperty.call(data.settings.exerciseRest, id);
  const rest = data.settings.exerciseRest[id] ?? data.settings.restSeconds;
  const autoProgress = (data.settings.progressStep[id] ?? 0) > 0;
  const progressStep =
    data.settings.progressStep[id] ?? units.fromDisplayWeight(units.weightStep);
  const next = nextTargetLabel(data, id, t('repsCol'));
  const mode = modeOf(data, id);
  const repsOnly = isRepsOnly(data, id);
  const custom = data.collections.custom.some((e) => e.id === id);
  const ownBar = hasOwnBar(data, id);
  const bar = barFor(data, id, ex.equipment);
  const hasBar = ex.equipment === 'Barbell' || ex.equipment === 'Machine';
  const similar = similarExercises(data, id, 4);
  // Dart notesFor(id).length and routinesWith(id).
  const noteCount = data.collections.notes.filter((n) => n.exerciseId === id).length;
  const inRoutines = data.collections.routines.filter((r) => r.exerciseIds.includes(id)).length;
  // Dart alternativesHere: only when the active place has not got the kit.
  const alts = alternativesHere(data, id, 3);
  const here = data.collections.places.find((pl) => pl.id === data.settings.activePlaceId) ?? null;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => store.getState().closeExerciseDetail()} hitSlop={10} style={styles.back}>
          <SvgPathIcon paths={Ic.chevronLeft} size={16} color={c.text} />
        </Pressable>
        <View style={styles.topActions}>
          {/* Dart: delete, edit and merge only ever show on your own exercises. */}
          {custom ? (
            <>
              <RoundAction label={t('delete')} onPress={() => setConfirmDelete(true)}>
                <Ph name="trash" size={16} color={c.textSecondary} />
              </RoundAction>
              <RoundAction label={t('editExercise')} onPress={() => setEditing(true)}>
                <Ph name="pencilSimple" size={16} color={c.textSecondary} />
              </RoundAction>
              {history.length > 0 ? (
                <RoundAction label={t('mergeExercise')} onPress={() => setMerging(true)}>
                  <Ph name="gitMerge" size={16} color={c.textSecondary} />
                </RoundAction>
              ) : null}
            </>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('favouritesOnly')}
            accessibilityState={{ selected: fav }}
            onPress={() => store.getState().toggleFavorite(id)}
            hitSlop={10}
          >
            <SvgPathIcon paths={Ic.star} size={18} color={fav ? c.accent : c.textSecondary} />
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60 }}>
        {/* Dart ExerciseMedia at its default 210px height, animating. */}
        {/* Dart: tapping the art opens the preview. */}
        {hasArt(ex.art) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={exName}
            onPress={() => setPreview(true)}
            style={{ alignItems: 'center', marginBottom: 18 }}
          >
            <ExerciseArt slug={ex.art} size={210} radius={20} live={demoLive} />
          </Pressable>
        ) : null}
        <Text style={[styles.name, { color: c.text }]}>{exName}</Text>
        <Text style={[styles.meta, { color: c.textTertiary }]}>
          {ex.equipment} · {ex.difficulty}
        </Text>

        {archived ? (
          <View style={[styles.banner, { backgroundColor: c.mutedFill, borderColor: c.border }]}>
            <Text style={[styles.bannerText, { color: c.textSecondary }]}>{t('archivedBanner')}</Text>
          </View>
        ) : null}

        {/* Dart _meta(secondaryLabel, ..., onTap: _editSecondary): the helper
            muscles are editable here, the primary one is not. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('secondaryLabel')}
          onPress={() => setEditSecondary(true)}
          style={styles.chips}
        >
          <Muscle c={c} label={muscleLabel(ex.primary, t)} primary />
          {ex.secondary.map((m) => (
            <Muscle key={m} c={c} label={muscleLabel(m, t)} />
          ))}
          <Muscle c={c} label="+" />
        </Pressable>

        {pr != null ? (
          <View style={[styles.prCard, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
            <Text style={[styles.sectionLabel, { color: c.textTertiary }]}>{t('personalRecord')}</Text>
            <Text style={[styles.prValue, { color: c.text }]}>{recordLabel(pr, units)}</Text>
            <Text style={[styles.prDetail, { color: c.textSecondary }]}>{recordDetail(pr, units)}</Text>
          </View>
        ) : null}

        {next != null ? (
          <View style={[styles.nextCard, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
            <Text style={[styles.sectionLabel, { color: c.textTertiary }]}>{t('nextTime')}</Text>
            <Text style={[styles.nextValue, { color: c.text }]}>{next}</Text>
          </View>
        ) : null}

        <GoalCard exerciseId={id} />

        {/* Dart _notesRow and _addToRoutineRow, which sit between the goal
            card and the settings group. Neither was ported: this exercise's
            journal could only be reached by scrolling the whole journal, and
            an exercise could only join a routine from inside that routine. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={titleCase(t('notes'))}
          onPress={() => store.getState().goNotes(id)}
          style={[styles.linkRow, { backgroundColor: c.bgRaised }]}
        >
          <View style={[styles.rowIcon, { backgroundColor: noteCount > 0 ? c.accentSoft : 'transparent' }]}>
            <Ph name="notebook" size={16} color={noteCount > 0 ? c.accent : c.textTertiary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.linkTitle, { color: c.text }]}>{titleCase(t('notes'))}</Text>
            <Text style={[styles.linkHint, { color: c.textSecondary }]}>
              {noteCount === 0 ? t('noteNoneForExercise') : t('noteCount', { n: noteCount })}
            </Text>
          </View>
          <Ph name="caretRight" size={15} color={c.textTertiary} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('addToRoutine')}
          onPress={() => setAddingToRoutine(true)}
          style={[styles.linkRow, { backgroundColor: c.bgRaised }]}
        >
          <View style={[styles.rowIcon, { backgroundColor: inRoutines > 0 ? c.accentSoft : 'transparent' }]}>
            <Ph name="listPlus" size={16} color={inRoutines > 0 ? c.accent : c.textTertiary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.linkTitle, { color: c.text }]}>{t('addToRoutine')}</Text>
            <Text style={[styles.linkHint, { color: c.textSecondary }]}>
              {t('inRoutines', { n: inRoutines })}
            </Text>
          </View>
          <Ph name="plus" size={16} color={c.textTertiary} />
        </Pressable>

        {/* Dart: the per-exercise settings group. */}
        <Text style={[styles.section, { color: c.text, marginTop: 24 }]}>
          {titleCase(t('exerciseSettings'))}
        </Text>
        <View style={[styles.settingsCard, { backgroundColor: c.bgRaised }]}>
          {/* Dart _modeRow: how this exercise is logged. */}
          <ChoiceRow
            icon={mode === 'cardio' ? 'personSimpleRun' : 'listNumbers'}
            label={t('exerciseTypeLabel')}
            hint={t('exerciseTypeHint')}
            value={mode}
            onPick={(m) => store.getState().setExerciseMode(id, m)}
            options={[
              { key: '', label: t('typeReps'), icon: 'barbell' },
              { key: 'time', label: t('typeTime'), icon: 'timer' },
              { key: 'cardio', label: t('typeCardio'), icon: 'personSimpleRun' },
            ]}
          />

          {/* Dart: distance-and-time work has no weight column to drop. */}
          {mode !== 'cardio' ? (
            <PrefRow
              icon="scales"
              label={mode === 'time' ? t('timeOnly') : t('repsOnly')}
              hint={t('repsOnlyHint')}
              onPress={() => store.getState().toggleRepsOnly(id)}
            >
              <TinySwitch on={repsOnly} />
            </PrefRow>
          ) : null}

          <PrefRow
            icon="timer"
            label={titleCase(t('restForExercise'))}
            hint={customRest ? t('restCustom') : t('restUsingDefault')}
          >
            <View style={styles.stepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="rest down"
                onPress={() => store.getState().setExerciseRest(id, rest - 15)}
                hitSlop={6}
                style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}
              >
                <Ph name="minus" weight="bold" size={13} color={c.text} />
              </Pressable>
              <Text style={[styles.stepVal, { color: c.text }]}>
                {rest === 0 ? t('restOff') : durationLabel(rest)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="rest up"
                onPress={() => store.getState().setExerciseRest(id, rest + 15)}
                hitSlop={6}
                style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}
              >
                <Ph name="plus" weight="bold" size={13} color={c.text} />
              </Pressable>
            </View>
          </PrefRow>

          {/* Dart _barRow: only bars and sleds have one. Tapping the hint resets. */}
          {hasBar ? (
            <PrefRow
              icon="barbell"
              label={titleCase(t('barWeightExercise'))}
              hint={ownBar ? t('barWeightCustom') : t('barWeightHint')}
              onPress={ownBar ? () => store.getState().setExerciseBar(id, null) : undefined}
            >
              <View style={styles.stepper}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="bar down"
                  onPress={() => store.getState().setExerciseBar(id, bar - units.weightStep)}
                  hitSlop={6}
                  style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}
                >
                  <Ph name="minus" weight="bold" size={13} color={c.text} />
                </Pressable>
                <Text style={[styles.stepVal, { color: c.text }]}>
                  {fmt(bar)} {units.units}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="bar up"
                  onPress={() => store.getState().setExerciseBar(id, bar + units.weightStep)}
                  hitSlop={6}
                  style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}
                >
                  <Ph name="plus" weight="bold" size={13} color={c.text} />
                </Pressable>
              </View>
            </PrefRow>
          ) : null}

          <PrefRow
            icon="sparkle"
            label={t('suggestInWorkouts')}
            hint={t('suggestInWorkoutsHint')}
            onPress={() => store.getState().toggleSuggest(id)}
          >
            <TinySwitch on={suggests(data, id)} />
          </PrefRow>

          {/* Dart gates both of these: there is no weight to add to. */}
          {!repsOnly && mode.length === 0 ? (
            <>
              <PrefRow
                icon="trendUp"
                label={t('autoProgress')}
                hint={t('autoProgressHint', { w: units.weightLabel(progressStep) })}
                onPress={() => store.getState().toggleProgress(id)}
              >
                <TinySwitch on={autoProgress} />
              </PrefRow>

              <PrefRow
                icon="fire"
                label={t('autoWarmup')}
                hint={t('autoWarmupHint')}
                onPress={() => store.getState().toggleAutoWarmup(id)}
              >
                <TinySwitch on={warmsUp(data, id)} />
              </PrefRow>
            </>
          ) : null}

          <PrefRow
            icon="archive"
            label={t('archiveExercise')}
            onPress={() => {
              store.getState().toggleArchived(id);
              // Dart only toasts on the way in, with an Undo.
              if (!archived) {
                showToast({
                  title: t('archivedToast'),
                  subtitle: t('archivedToastHint'),
                  icon: 'archive',
                  iconWeight: 'fill',
                  accent: 'accent',
                  action: t('undo'),
                  onPress: () => store.getState().toggleArchived(id),
                });
              }
            }}
          >
            <TinySwitch on={archived} />
          </PrefRow>
        </View>

        {/* Dart puts a plain stopwatch right after the settings group. */}
        <StopwatchCard />

        <Text style={[styles.section, { color: c.text, marginTop: 24 }]}>{titleCase(t('howTo'))}</Text>
        {exSteps.length === 0 ? (
          <Text style={[styles.body, { color: c.textSecondary }]}>{t('noStepsYet')}</Text>
        ) : (
          exSteps.map((step, i) => (
            <View key={i} style={styles.step}>
              <Text style={[styles.stepNum, { color: c.accent }]}>{i + 1}</Text>
              <Text style={[styles.stepText, { color: c.textSecondary }]}>{step}</Text>
            </View>
          ))
        )}

        <Text style={[styles.section, { color: c.text, marginTop: 24 }]}>{titleCase(t('history'))}</Text>
        {history.length === 0 ? (
          <Text style={[styles.body, { color: c.textSecondary }]}>
            {t('noHistory')}
          </Text>
        ) : (
          history.map((h, i) => (
            <View key={i} style={[styles.histRow, { borderBottomColor: c.border }]}>
              <Text style={[styles.histDate, { color: c.text }]}>{shortDate(h.date)}</Text>
              <Text style={[styles.histSets, { color: c.textTertiary }]}>{setsSummary(h.ex.sets, units)}</Text>
            </View>
          ))
        )}
        {/* Dart _notHere: the exercise needs kit this place has not got, so
            offer what you could load instead. */}
        {alts.length > 0 && here != null ? (
          <View style={[styles.notHere, { backgroundColor: c.bgRaised, borderColor: c.warn }]}>
            <View style={styles.notHereTop}>
              <Ph name="mapPin" size={16} color={c.warn} />
              <Text style={[styles.notHereTitle, { color: c.text, flex: 1 }]}>
                {t('notHere', { gear: equipmentLabel(ex.equipment, t).toLowerCase(), place: here.name })}
              </Text>
            </View>
            <Text style={[styles.notHereWhy, { color: c.textSecondary }]}>{t('notHereWhy')}</Text>
            <Text style={[styles.altLabel, { color: c.textTertiary }]}>{t('altHere')}</Text>
            {alts.map((sx) => (
              <SimilarRow key={sx.id} ex={sx} c={c} locale={locale} />
            ))}
          </View>
        ) : null}
        {similar.length > 0 ? (
          <>
            <Text style={[styles.section, { color: c.text, marginTop: 24 }]}>{titleCase(t('similar'))}</Text>
            {similar.map((sx) => (
              <SimilarRow key={sx.id} ex={sx} c={c} locale={locale} />
            ))}
          </>
        ) : null}
      </ScrollView>

      {/* Dart _merge: pick a target, confirm, then move the history over. */}
      <MergeSheet
        fromId={id}
        visible={merging}
        onCancel={() => setMerging(false)}
        onPick={(toId) => {
          setMerging(false);
          setMergeTo(toId);
        }}
      />

      <ConfirmSheet
        visible={mergeTo != null}
        title={t('mergeExerciseTitle')}
        body={t('mergeExerciseBody', {
          from: exName,
          to: mergeTo == null ? '' : localizedExerciseName(mergeTo, locale, targetName(data, mergeTo)),
        })}
        confirmLabel={t('mergeExercise')}
        cancelLabel={t('cancel')}
        danger={false}
        onCancel={() => setMergeTo(null)}
        onConfirm={() => {
          const to = mergeTo;
          setMergeTo(null);
          if (to == null) return;
          if (store.getState().mergeExerciseInto(id, to)) {
            showToast({
              title: t('mergedToast'),
              subtitle: localizedExerciseName(to, locale, targetName(data, to)),
              icon: 'gitMerge',
              accent: 'accent',
            });
          }
        }}
      />

      <ConfirmSheet
        visible={confirmDelete}
        title={t('deleteExerciseTitle')}
        body={t('deleteExerciseBody', { name: exName })}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          store.getState().closeExerciseDetail();
          store.getState().deleteCustomExercise(id);
        }}
      />

      {editing ? <CreateExerciseSheet editing={ex} onClose={() => setEditing(false)} /> : null}
      {preview ? <ExercisePreview exercise={ex} onClose={() => setPreview(false)} /> : null}
      {editSecondary ? <SecondarySheet id={id} onClose={() => setEditSecondary(false)} /> : null}

      {/* Dart _pickRoutine. */}
      {addingToRoutine ? (
        <AddToRoutineSheet exerciseId={id} onClose={() => setAddingToRoutine(false)} />
      ) : null}

    </View>
  );
}

function Muscle({ c, label, primary }: { c: GymColors; label: string; primary?: boolean }): React.JSX.Element {
  return (
    <View
      style={[
        styles.muscle,
        { backgroundColor: primary ? c.accentSoft : c.mutedFill, borderColor: primary ? c.accent : c.border },
      ]}
    >
      <Text style={[styles.muscleText, { color: primary ? c.accent : c.textSecondary }]}>{label}</Text>
    </View>
  );
}

/**
 * Dart _similarRow: art, the name, and the localised equipment under it -
 * not the raw catalog id, and not the difficulty, which Dart leaves off.
 */
function SimilarRow({ ex, c, locale }: { ex: Exercise; c: GymColors; locale: string }): React.JSX.Element {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={localizedExerciseName(ex.id, locale, ex.name)}
      onPress={() => store.getState().openExercise(ex.id)}
      style={[styles.similarRow, { backgroundColor: c.bgRaised }]}
    >
      <ExerciseArt slug={ex.art} size={48} radius={14} bordered={false} />
      <View style={{ flex: 1, marginLeft: 13 }}>
        <Text numberOfLines={1} style={[styles.similarName, { color: c.text }]}>
          {localizedExerciseName(ex.id, locale, ex.name)}
        </Text>
        <Text numberOfLines={1} style={[styles.similarSub, { color: c.textSecondary }]}>
          {equipmentLabel(ex.equipment, t)}
        </Text>
      </View>
      <SvgPathIcon paths={Ic.chevronRight} size={15} color={c.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  back: { paddingVertical: 4 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backText: { fontSize: 15, fontWeight: '700' },
  name: { fontSize: 26, fontWeight: '800', marginTop: 8 },
  meta: { fontSize: 13, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  muscle: { paddingHorizontal: 12, height: 30, borderRadius: 15, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  muscleText: { fontSize: 13, fontWeight: '600' },
  prCard: { marginTop: 22, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 16 },
  sectionLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3 },
  // Dart _section: a real heading, not a label.
  section: { fontSize: 18, fontWeight: '700' },
  banner: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 12, marginTop: 14 },
  bannerText: { fontSize: 12.5, fontWeight: '600', lineHeight: 17 },
  nextCard: { marginTop: 12, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 16 },
  nextValue: { fontSize: 20, fontWeight: '800', marginTop: 6 },
  settingsCard: { borderRadius: 20, paddingHorizontal: 16, marginTop: 10, overflow: 'hidden' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepVal: { fontSize: 13, fontWeight: '700', minWidth: 46, textAlign: 'center' },
  // Dart's _notesRow / _addToRoutineRow: a 20-radius row with a tinted glyph.
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginTop: 10,
  },
  rowIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  linkTitle: { fontSize: 14.5, fontWeight: '500' },
  linkHint: { fontSize: 11.5, fontWeight: '500', marginTop: 3 },
  similarRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, paddingLeft: 12, paddingRight: 14, paddingVertical: 9, marginTop: 8 },
  notHere: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16, marginTop: 24 },
  notHereTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  notHereTitle: { fontSize: 14, fontWeight: '600' },
  notHereWhy: { fontSize: 12.5, fontWeight: '500', lineHeight: 17.5, marginTop: 4, marginLeft: 26 },
  altLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.5, marginTop: 14, marginBottom: -2 },
  similarName: { fontSize: 14.5, fontWeight: '600' },
  similarSub: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  prValue: { fontSize: 26, fontWeight: '800', marginTop: 6 },
  prDetail: { fontSize: 13, marginTop: 2 },
  body: { fontSize: 14, marginTop: 8, lineHeight: 20 },
  step: { flexDirection: 'row', marginTop: 10, gap: 10 },
  stepNum: { fontSize: 14, fontWeight: '800', width: 18 },
  stepText: { fontSize: 14, flex: 1, lineHeight: 20 },
  histRow: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  histDate: { fontSize: 14, fontWeight: '700' },
  histSets: { fontSize: 13, marginTop: 3 },
});
