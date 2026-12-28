import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { lerpColor } from '../../theme/heat';
import { type GymColors } from '../../theme/tokens';
import { Units } from '../../utils/units';
import { durationLabel, fmt } from '../../utils/num';
import type { SessionExercise, SessionSet } from '../../models/liveSession';
import { SetKind } from '../../models/workout';
import { useT, useLocale, type TFunction } from '../../i18n/useT';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { TimerPanel } from '../../components/TimerPanel';
import { SessionOverviewSheet } from './SessionOverviewSheet';
import { RulerSheet, type RulerRequest } from '../../components/RulerSheet';
import { SetSheet } from './SetSheet';
import { ExercisePreview } from '../../components/ExercisePreview';
import { elapsedLabel, sessionSetCount } from '../../state/sessionLogic';
import { HOLD_LEAD_IN, holdLead, holdRemaining, holding } from '../../state/store';
import { allExercises, isRepsOnly, modeOf } from '../../catalog/library';
import { chainAt } from '../../state/routineLogic';
import { ConfirmSheet, RoundAction } from '../../components/kit';
import { ExerciseActions } from './ExerciseActions';
import { Ph } from '../../icons/Ph';
import { ExerciseArt, hasArt } from '../../components/ExerciseArt';
import { muscleLabel } from '../../catalog/labels';
import { longDate } from '../../utils/dates';
import { Ic, SvgPathIcon } from '../../icons/Ic';
import { titleCase } from '../../utils/format';
import { setKindColor, setKindTag } from '../../theme/setKind';
import { plateHint } from '../../stats/plateHint';
import { lastSummaryFor, nextTarget, nextTargetLabel } from '../../stats/lastTime';

/** Dart _manualChip: a bordered pill holding an icon and a value. */
function ManualChip({
  c,
  icon,
  value,
  label,
  onPress,
}: {
  c: GymColors;
  icon: 'clock' | 'timer';
  value: string;
  label: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.manualChip, { backgroundColor: c.bgRaised, borderColor: c.border }]}
    >
      <Ph name={icon} size={15} color={c.brass} />
      <View style={{ width: 8 }} />
      <Text style={[styles.manualChipText, { color: c.text }]}>{value}</Text>
    </Pressable>
  );
}

/** Dart TimeOfDay.format: the clock time in the locale's own shape. */
function clockOfDay(d: Date): string {
  return clockOfDayFromMinutes(d.getHours() * 60 + d.getMinutes());
}

function clockOfDayFromMinutes(minuteOfDay: number): string {
  const h = Math.trunc(minuteOfDay / 60) % 24;
  const m = minuteOfDay % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Dart _secondAction: what sits beside ADD SET. A reps-only exercise offers
 * to put weight back on; an ordinary one offers the warm-up ramp, or to take
 * it away again. Timed and cardio exercises get neither.
 */
function secondAction(
  g: ReturnType<typeof store.getState>,
  exIdx: number,
  exId: string | null,
  mode: string,
  repsOnly: boolean,
  t: TFunction,
): { label: string; onPress: () => void } | null {
  if (mode === 'cardio' || exId == null) return null;
  if (repsOnly) {
    return { label: t('addWeightAction').toUpperCase(), onPress: () => store.getState().toggleRepsOnly(exId) };
  }
  if (mode !== '') return null;
  if (g.hasWarmup(exIdx)) {
    return { label: t('removeWarmup').toUpperCase(), onPress: () => store.getState().removeWarmupSets(exIdx) };
  }
  return { label: t('addWarmup'), onPress: () => store.getState().addWarmupSets(exIdx) };
}

/** Dart _circleBtn: the round prev/next beside the main action. */
function CircleBtn({
  c,
  label,
  icon,
  enabled,
  onPress,
}: {
  c: GymColors;
  label: string;
  icon: Parameters<typeof SvgPathIcon>[0]['paths'];
  enabled: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onPress}
      style={[styles.circleBtn, { backgroundColor: c.bgRaised, borderColor: c.border }]}
    >
      <SvgPathIcon paths={icon} size={16} color={enabled ? c.text : c.textTertiary} />
    </Pressable>
  );
}

/**
 * Dart _stripColor: the current exercise is ember (sage once it is finished),
 * a finished one sage, a part-done one a muted sage, the rest flat.
 */
function stripColor(c: GymColors, ex: SessionExercise, current: boolean): string {
  const done = ex.sets.length > 0 && ex.sets.every((st) => st.done);
  if (current) return done ? c.sage : c.ember;
  if (done) return c.sage;
  if (ex.sets.some((st) => st.done)) return lerpColor(c.bgRaised2, c.sage, 0.45);
  return c.bgRaised2;
}

/** The live workout: log reps/weight per set, tick sets done (rest starts), finish → a LoggedSession. */
export function SessionScreen(): React.JSX.Element | null {
  useStore((s) => s.sessionRev); // re-render on any session mutation
  const settings = useStore((s) => s.data?.settings);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [, setTick] = useState(0);
  const [kindSheet, setKindSheet] = useState<{ exIdx: number; setIdx: number } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dropping, setDropping] = useState<number | null>(null);
  const [overview, setOverview] = useState(false);
  const [editing, setEditing] = useState<RulerRequest | null>(null);
  const [actions, setActions] = useState<{ mode: 'swap' | 'add'; exIdx: number; exId: string } | null>(null);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const g = store.getState();
  const live = g.data?.collections.live;
  if (live == null || settings == null) return null;

  const units = new Units(settings);
  const idx = Math.min(Math.max(live.currentIndex, 0), live.exercises.length - 1);
  const ex = live.exercises[idx];
  const chain = chainAt(live.exercises, idx);
  const exMode = ex == null || g.data == null ? '' : modeOf(g.data, ex.id);
  const exRepsOnly = ex == null || g.data == null ? false : isRepsOnly(g.data, ex.id);
  const restLeft = live.restRemaining;
  const kindTarget = kindSheet == null ? null : live.exercises[kindSheet.exIdx]?.sets[kindSheet.setIdx];
  const previewEx = preview == null ? null : allExercises(g.data!).find((e) => e.id === preview) ?? null;
  const setCount = sessionSetCount(live);
  const onHold = holding(g) && g.holdExIdx === idx;
  const lead = holdLead(g);
  const mainAction = buildMainAction(g, live, idx, exMode, t);
  const second = secondAction(g, idx, ex?.id ?? null, exMode, exRepsOnly, t);
  const total = live.restRemaining != null ? g.restTotalSec : 0;
  const paused = useStore((st) => st.sessionPaused);
  const locked = useStore((st) => st.sessionLocked) && !live.manual;
  // Dart demoSize: large, small or off, straight from Settings.
  const demoSize = settings.demoSize;
  const def = ex == null || g.data == null ? null : allExercises(g.data).find((x) => x.id === ex.id) ?? null;
  const manualStart = g.manualStart();
  const manualMinutes = g.manualMinutes();

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Dart _manualBar: no clock at all, just the day you are logging for
          and two chips for when it started and how long it took. */}
      {live.manual ? (
        <View style={[styles.topBar, { paddingTop: insets.top + 10, flexDirection: 'column', alignItems: 'stretch' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <RoundAction
              onPress={() => store.getState().stepOutOfSession()}
              label={t('stepOutOfWorkout')}
              size={36}
            >
              <Ph name="caretDown" weight="bold" size={15} color={c.text} />
            </RoundAction>
            <View style={{ width: 12 }} />
            <Ph name="calendarPlus" size={15} color={c.brass} />
            <View style={{ width: 8 }} />
            <Text numberOfLines={1} style={[styles.logging, { color: c.brass, flex: 1 }]}>
              {`${t('logging')} · ${longDate(manualStart ?? new Date(), locale)}`}
            </Text>
          </View>
          <View style={{ height: 12 }} />
          <View style={{ flexDirection: 'row' }}>
            <ManualChip
              c={c}
              icon="clock"
              value={clockOfDay(manualStart ?? new Date())}
              label={t('manualStartTime')}
              onPress={() => {
                const from = manualStart ?? new Date();
                setEditing({
                  title: t('manualStartTime'),
                  value: from.getHours() * 60 + from.getMinutes(),
                  min: 0,
                  max: 24 * 60 - 5,
                  step: 5,
                  majorEvery: 12,
                  label: (v) => clockOfDayFromMinutes(Math.round(v)),
                  onSave: (v) => store.getState().setManualStart(Math.round(v)),
                });
              }}
            />
            <View style={{ width: 8 }} />
            <ManualChip
              c={c}
              icon="timer"
              value={manualMinutes === 0 ? t('manualDurationUnset') : `${manualMinutes} min`}
              label={t('manualDuration')}
              onPress={() =>
                setEditing({
                  title: t('manualDuration'),
                  value: manualMinutes === 0 ? 60 : manualMinutes,
                  min: 5,
                  max: 240,
                  step: 5,
                  majorEvery: 6,
                  label: (v) => `${Math.round(v)} min`,
                  onSave: (v) => store.getState().setManualMinutes(Math.round(v)),
                })
              }
            />
          </View>
        </View>
      ) : (
      // Dart _liveBar: step out, a status dot, the clock, lock and pause.
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
          <RoundAction
            onPress={() => store.getState().stepOutOfSession()}
            label={t('stepOutOfWorkout')}
            size={36}
          >
            <Ph name="caretDown" weight="bold" size={15} color={c.text} />
          </RoundAction>
          <View style={{ width: 10 }} />
          <View
            style={[styles.statusDot, { backgroundColor: paused ? c.textTertiary : c.ember }]}
          />
          <View style={{ width: 8 }} />
          <Text
            numberOfLines={1}
            style={[styles.status, { color: paused ? c.textTertiary : c.ember }]}
          >
            {paused ? t('paused') : t('inProgress')}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[styles.clock, { color: paused ? c.textSecondary : c.text }]}>
            {durationLabel(g.sessionElapsedSec())}
          </Text>
          <View style={{ width: 6 }} />
          {locked ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('lockWorkout')}
              onPress={() => store.getState().toggleSessionLock(true)}
              hitSlop={6}
              style={[styles.barBtn, { backgroundColor: c.bgRaised2, borderColor: c.border }]}
            >
              <Ph name="fingerprint" size={17} color={c.text} />
            </Pressable>
          )}
          <View style={{ width: 6 }} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={paused ? t('resumeWorkout') : t('pauseWorkout')}
            onPress={() => store.getState().toggleSessionPause()}
            hitSlop={6}
            style={[
              styles.barBtn,
              { backgroundColor: paused ? c.ember : c.bgRaised2, borderColor: paused ? c.ember : c.border },
            ]}
          >
            <Ph name={paused ? 'play' : 'pause'} weight="fill" size={16} color={paused ? c.onEmber : c.text} />
          </Pressable>
        </View>
      </View>
      )}

      {/* Dart _progressStrip: where you are, and a bar per exercise. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('workoutOverview')}
        onPress={() => setOverview(true)}
        disabled={locked}
        style={styles.strip}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[styles.stripLabel, { color: c.textSecondary, flex: 1 }]}>
            {t('exerciseXofY', { i: idx + 1, n: live.exercises.length })}
          </Text>
          {locked ? null : (
            <>
              <Ph name="listBullets" size={14} color={c.textSecondary} />
              <View style={{ width: 5 }} />
              <Text style={[styles.stripAll, { color: c.textSecondary }]}>{t('allExercisesShort')}</Text>
            </>
          )}
        </View>
        <View style={{ height: 9 }} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          {live.exercises.map((sx, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                marginLeft: i === 0 ? 0 : live.exercises.length > 12 ? 2 : 4,
                height: i === idx ? 6 : 4,
                borderRadius: 3,
                backgroundColor: stripColor(c, sx, i === idx),
              }}
            />
          ))}
        </View>
      </Pressable>

      {/* Dart _holdPanel: the same TimerPanel, counting a hold down. */}
      {onHold ? (
        <View style={{ paddingHorizontal: 20, paddingBottom: 6 }}>
          <TimerPanel
            label={lead > 0 ? t('getReady') : exMode === 'cardio' ? t('kindCardio') : t('holdLabel')}
            remaining={lead > 0 ? lead : (holdRemaining(g) ?? 0)}
            total={lead > 0 ? HOLD_LEAD_IN : g.holdTotal}
            elapsed={elapsedLabel(g.sessionElapsedSec())}
            elapsedLabel={t('elapsedCaps')}
            sets={`${setCount.done}/${setCount.total}`}
            setsLabel={t('setsCaps')}
            hint={g.holdPaused ? t('holdPausedHint') : t('tapToPause')}
            color={c.accent}
            onPress={() => store.getState().toggleHoldPause()}
          />
        </View>
      ) : null}

      {/* Dart _restPanel: the full timer panel, not a bar. */}
      {!onHold && restLeft != null ? (
        <View style={{ paddingHorizontal: 20, paddingBottom: 6 }}>
          <TimerPanel
            label={t('liveResting')}
            remaining={restLeft}
            total={total}
            elapsed={elapsedLabel(g.sessionElapsedSec())}
            elapsedLabel={t('elapsedCaps')}
            sets={`${setCount.done}/${setCount.total}`}
            setsLabel={t('setsCaps')}
            hint={t('tapToSkip')}
            onPress={() => store.getState().skipRest()}
            onMinus={() => store.getState().nudgeRest(-15)}
            onPlus={() => store.getState().nudgeRest(15)}
          />
        </View>
      ) : null}

      {ex == null ? null : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
          {/* Dart _exerciseHeader: the name, a muscle pill and a swap pill,
              with the demo under it at the size Settings asks for. */}
          {chain.length > 1 ? (
            <View style={styles.superset}>
              <Ph name="link" size={11} color={c.brass} />
              <Text style={[styles.supersetText, { color: c.brass }]}>
                {`${t('superset')} ${chain.indexOf(idx) + 1}/${chain.length}`}
              </Text>
            </View>
          ) : null}
          <Text style={[styles.exName, { color: c.text }]}>
            {localizedExerciseName(ex.id, locale, ex.name)}
          </Text>
          <View style={{ height: 8 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={[styles.musclePill, { backgroundColor: c.emberSoft }]}>
              <Text style={[styles.musclePillText, { color: c.ember }]}>
                {muscleLabel(ex.primary, t)}
              </Text>
            </View>
            {paused || live.manual ? null : (
              <>
                <View style={{ width: 8 }} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('swapExercise')}
                  onPress={() => setActions({ mode: 'swap', exIdx: idx, exId: ex.id })}
                  style={[styles.swapPill, { borderColor: c.border }]}
                >
                  <Ph name="arrowsLeftRight" size={12} color={c.textSecondary} />
                  <View style={{ width: 5 }} />
                  <Text style={[styles.swapPillText, { color: c.textSecondary }]}>
                    {t('swapShort')}
                  </Text>
                </Pressable>
              </>
            )}
          </View>

          {demoSize !== 'off' && def != null && hasArt(def.art) ? (
            <>
              <View style={{ height: 14 }} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={localizedExerciseName(ex.id, locale, ex.name)}
                onPress={() => setPreview(ex.id)}
              >
                <ExerciseArt
                  slug={def.art}
                  size={demoSize === 'small' ? 104 : 170}
                  radius={demoSize === 'small' ? 18 : 22}
                  live
                  fill={demoSize !== 'small'}
                />
              </Pressable>
            </>
          ) : null}

          <View style={{ height: 4 }} />
          <ExerciseHints exIdx={idx} exId={ex.id} c={c} t={t} />

          {/* Dart _headers: the columns follow how the exercise is logged. */}
          <View style={styles.colHead}>
            <Text style={[styles.colLabel, { color: c.textTertiary, width: 28 }]}>#</Text>
            {exMode === 'cardio' ? (
              <Text style={[styles.colLabel, { color: c.textTertiary, flex: 1, textAlign: 'center' }]}>
                {t('distanceCol', { unit: units.distanceUnit.toUpperCase() })}
              </Text>
            ) : null}
            <Text style={[styles.colLabel, { color: c.textTertiary, flex: 1, textAlign: 'center' }]}>
              {exMode === 'cardio' || exMode === 'time' ? t('timeCol') : t('repsCol')}
            </Text>
            {settings?.logRpe === true && exMode !== 'cardio' ? (
              <Text style={[styles.colLabel, { color: c.textTertiary, flex: 1, textAlign: 'center' }]}>RPE</Text>
            ) : null}
            {exMode === 'cardio' || exRepsOnly ? null : (
            <Text style={[styles.colLabel, { color: c.textTertiary, flex: 1.4, textAlign: 'center' }]}>
              {t('weightCol', { unit: units.units.toUpperCase() })}
            </Text>
            )}
            <View style={{ width: 40 }} />
          </View>

          {ex.sets.map((set, i) => (
            <SetRow
              key={i}
              set={set}
              i={i}
              exIdx={idx}
              units={units}
              c={c}
              logRpe={settings.logRpe === true}
              working={workingUpTo(ex.sets, i)}
              usesRir={settings.effortScale === 'rir'}
              t={t}
              onOpenKind={() => setKindSheet({ exIdx: idx, setIdx: i })}
              onEditValue={setEditing}
              mode={exMode}
              repsOnly={exRepsOnly}
            />
          ))}

          {/* Dart: ADD SET, with the warm-up or add-weight action beside it. */}
          <View style={{ flexDirection: 'row' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('addSet')}
              onPress={() => store.getState().addSet(idx)}
              style={[styles.addSet, { borderColor: c.border, flex: 1 }]}
            >
              <Text style={[styles.addSetText, { color: c.accent }]}>{t('addSet')}</Text>
            </Pressable>
            {second == null ? null : (
              <>
                <View style={{ width: 8 }} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={second.label}
                  onPress={second.onPress}
                  style={[styles.addSet, { borderColor: c.border, flex: 1 }]}
                >
                  <Text style={[styles.addSetText, { color: c.accent }]}>{second.label}</Text>
                </Pressable>
              </>
            )}
          </View>

          <View style={{ height: 22 }} />

          {/* Dart: a ghost Add exercise button with the note pencil beside it. */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('addExercise')}
              onPress={() => setActions({ mode: 'add', exIdx: idx, exId: ex.id })}
              style={[styles.ghost, { borderColor: c.border, flex: 1 }]}
            >
              <Ph name="plus" size={15} color={c.text} />
              <View style={{ width: 9 }} />
              <Text style={[styles.ghostText, { color: c.text }]}>{titleCase(t('addExercise'))}</Text>
            </Pressable>
            <View style={{ width: 10 }} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('addNote')}
              onPress={() => store.getState().openNoteEditor({ exerciseId: ex.id })}
              style={styles.noteBtn}
            >
              <Ph name="notePencil" size={17} color={c.ember} />
            </Pressable>
          </View>

          <View style={{ height: 16 }} />

          {/* Dart: ‹ prev, the main action, › next. A clocked set is started
              and stopped rather than ticked. */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <CircleBtn
              c={c}
              label={t('back')}
              icon={Ic.chevronLeft}
              enabled={!locked && idx > 0}
              onPress={() => store.getState().prevExercise()}
            />
            <View style={{ width: 10 }} />
            <View style={{ flex: 1 }}>
              {mainAction == null ? null : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={mainAction.label}
                  onPress={mainAction.onPress}
                  style={[styles.mainAction, { backgroundColor: c.ember }]}
                >
                  <Text style={[styles.mainActionText, { color: c.onEmber }]}>
                    {mainAction.label}
                  </Text>
                </Pressable>
              )}
            </View>
            <View style={{ width: 10 }} />
            <CircleBtn
              c={c}
              label={t('nextExercise')}
              icon={Ic.chevronRightBold}
              enabled={!locked && idx < live.exercises.length - 1}
              onPress={() => store.getState().nextExercise()}
            />
          </View>

          <View style={{ height: 10 }} />

          {/* Dart's footer: drop this exercise, or finish the workout. */}
          {locked ? null : (
            <View style={styles.footerRow}>
              {live.exercises.length > 1 ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('dropExerciseAction')}
                    onPress={() => setDropping(idx)}
                    style={styles.footerBtn}
                  >
                    <Text style={[styles.footerText, { color: c.textSecondary }]}>
                      {t('dropExerciseAction')}
                    </Text>
                  </Pressable>
                  <View style={[styles.footerBar, { backgroundColor: c.border }]} />
                </>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={titleCase(t('finishSession'))}
                onPress={() => store.getState().finishSession()}
                style={styles.footerBtn}
              >
                <Text style={[styles.footerText, { color: c.textSecondary }]}>
                  {titleCase(t('finishSession'))}
                </Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      )}
      {overview ? <SessionOverviewSheet onClose={() => setOverview(false)} /> : null}
      {editing != null ? (
        <RulerSheet request={editing} onClose={() => setEditing(null)} />
      ) : null}


      {actions != null ? (
        <ExerciseActions
          mode={actions.mode}
          exIdx={actions.exIdx}
          exId={actions.exId}
          onClose={() => setActions(null)}
        />
      ) : null}

      <ConfirmSheet
        visible={dropping != null}
        title={t('dropExercise')}
        body={t('dropExerciseBody', {
          name: dropping == null ? '' : localizedExerciseName(
            live.exercises[dropping]?.id ?? '', locale, live.exercises[dropping]?.name ?? '',
          ),
        })}
        confirmLabel={t('drop')}
        cancelLabel={t('cancel')}
        onCancel={() => setDropping(null)}
        onConfirm={() => {
          const at = dropping;
          setDropping(null);
          if (at != null) store.getState().removeSessionExercise(at);
        }}
      />

      {previewEx != null ? (
        <ExercisePreview exercise={previewEx} onClose={() => setPreview(null)} />
      ) : null}

      {kindSheet != null && kindTarget != null ? (
        <SetSheet
          exIdx={kindSheet.exIdx}
          setIdx={kindSheet.setIdx}
          current={kindTarget.kind}
          onClose={() => setKindSheet(null)}
        />
      ) : null}
    </View>
  );
}

function Stepper({
  value,
  onDec,
  onInc,
  onEdit,
  c,
}: {
  value: string;
  onDec: () => void;
  onInc: () => void;
  /** Dart _miniStepper's onEdit: tapping the number opens the wheel. */
  onEdit?: () => void;
  c: GymColors;
}): React.JSX.Element {
  return (
    <View style={styles.stepper}>
      <Pressable onPress={onDec} hitSlop={6} style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}>
        <Ph name="minus" weight="bold" size={14} color={c.text} />
      </Pressable>
      <Pressable onPress={onEdit} disabled={onEdit == null} hitSlop={4}>
        <Text style={[styles.stepVal, { color: c.text }]}>{value}</Text>
      </Pressable>
      <Pressable onPress={onInc} hitSlop={6} style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}>
        <Text style={[styles.stepSign, { color: c.text }]}>+</Text>
      </Pressable>
    </View>
  );
}

/** Label key per set kind, from setType* in the ARB (the badge text is setKindTag). */
const KIND_KEY: Record<number, string> = {
  [SetKind.normal]: 'setTypeNormal',
  [SetKind.warmup]: 'setTypeWarmup',
  [SetKind.drop]: 'setTypeDrop',
  [SetKind.failure]: 'setTypeFailure',
  [SetKind.restPause]: 'setTypeRestPause',
};

function SetRow({
  set,
  i,
  exIdx,
  units,
  c,
  logRpe,
  working,
  usesRir,
  t,
  onOpenKind,
  onEditValue,
  mode,
  repsOnly,
}: {
  set: SessionSet;
  i: number;
  exIdx: number;
  units: Units;
  c: GymColors;
  logRpe: boolean;
  /** 1-based index among the sets that count (warm-ups excluded), as in _setBadge. */
  working: number;
  usesRir: boolean;
  t: TFunction;
  onOpenKind: () => void;
  /** Dart _ruler: open the wheel for this cell. */
  onEditValue: (r: RulerRequest) => void;
  /** '' (reps & weight), 'time' or 'cardio', as Dart's modeOf gives. */
  mode: string;
  repsOnly: boolean;
}): React.JSX.Element {
  // Dart _setBadge: the working number, the kind tag, and — when effort is NOT
  // shown in its own column — the recorded RPE/RIR appended to the badge.
  const tag = setKindTag(set.kind);
  const base = set.kind === SetKind.warmup ? tag : tag === '' ? String(working) : `${working}\u00b7${tag}`;
  const badgeText =
    set.rpe == null || logRpe ? base : `${base}${effortTag(set.rpe, usesRir)}`;
  return (
    <View style={[styles.setRow, { backgroundColor: set.done ? c.sageSoft : 'transparent' }]}>
      <Pressable
        onPress={onOpenKind}
        hitSlop={8}
        accessibilityLabel={t(KIND_KEY[set.kind] ?? 'setTypeNormal')}
        style={styles.kindTap}
      >
        <Text numberOfLines={1} style={[styles.setNum, { color: setKindColor(c, set.kind) }]}>
          {badgeText}
        </Text>
      </Pressable>
      {/* Dart _cells: cardio logs distance + time, a hold logs time (+ weight
          when it is loaded), everything else reps + weight. */}
      {mode === 'cardio' ? (
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Stepper
            c={c}
            value={units.distanceValue(set.km ?? 0)}
            onDec={() => store.getState().bumpSessionDistance(exIdx, i, -1)}
            onInc={() => store.getState().bumpSessionDistance(exIdx, i, 1)}
          />
        </View>
      ) : null}
      {mode === 'cardio' || mode === 'time' ? (
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Stepper
            c={c}
            value={durationLabel(set.sec ?? 0)}
            onDec={() => store.getState().bumpSessionSeconds(exIdx, i, mode === 'cardio' ? -60 : -15)}
            onInc={() => store.getState().bumpSessionSeconds(exIdx, i, mode === 'cardio' ? 60 : 15)}
          />
        </View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Stepper
            c={c}
            value={String(set.reps)}
            onDec={() => store.getState().bumpReps(exIdx, i, -1)}
            onInc={() => store.getState().bumpReps(exIdx, i, 1)}
            onEdit={() =>
              onEditValue({
                title: t('repsTitle'),
                value: set.reps,
                min: 0,
                max: 100,
                step: 1,
                majorEvery: 5,
                onSave: (v) => store.getState().setSessionReps(exIdx, i, Math.round(v)),
              })
            }
          />
        </View>
      )}
      {logRpe && mode !== 'cardio' ? (
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Stepper
            c={c}
            value={set.rpe == null ? '–' : String(set.rpe)}
            onDec={() => store.getState().setSetRpe(exIdx, i, set.rpe == null ? 8 : set.rpe - 1)}
            onInc={() => store.getState().setSetRpe(exIdx, i, set.rpe == null ? 8 : set.rpe + 1)}
          />
        </View>
      ) : null}
      {mode === 'cardio' || repsOnly ? null : (
        <View style={{ flex: 1.4, alignItems: 'center' }}>
          <Stepper
            c={c}
            value={units.weightValue(set.weight)}
            onDec={() => store.getState().bumpWeight(exIdx, i, -1)}
            onInc={() => store.getState().bumpWeight(exIdx, i, 1)}
            onEdit={() =>
              onEditValue({
                title: t('weightTitle', { unit: units.units.toUpperCase() }),
                value: Number(units.weightValue(set.weight)),
                min: 0,
                max: units.isLb ? 660 : 300,
                step: units.isLb ? 1 : 0.5,
                majorEvery: 10,
                label: (v) => `${v} ${units.units}`,
                onSave: (v) => store.getState().setSessionWeightShown(exIdx, i, v),
              })
            }
          />
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Mark set ${i + 1} ${set.done ? 'not done' : 'done'}`}
        onPress={() => store.getState().toggleSet(exIdx, i)}
        style={[styles.doneBox, { borderColor: set.done ? c.sage : c.border, backgroundColor: set.done ? c.sage : 'transparent' }]}
      >
        {set.done ? <Ph name="check" weight="bold" size={14} color={c.bg} /> : null}
      </Pressable>
    </View>
  );
}

/**
 * Dart _mainAction: a clocked set gets Start / Stop instead of a tick, so a
 * plank or a run is timed rather than guessed.
 */
function buildMainAction(
  g: ReturnType<typeof store.getState>,
  live: { exercises: { sets: { done: boolean; sec: number | null }[] }[] },
  exIdx: number,
  mode: string,
  t: TFunction,
): { label: string; onPress: () => void } | null {
  const sets = live.exercises[exIdx]?.sets ?? [];
  const pending = sets.findIndex((st) => !st.done);
  if (pending < 0) return null;
  const clocked = mode.length > 0 && (sets[pending]?.sec ?? 30) > 0;
  if (clocked) {
    if (holding(g) && g.holdExIdx === exIdx) {
      return g.holdPaused
        ? { label: t('finishHoldNow'), onPress: () => store.getState().completeHold() }
        : {
            label: `${t('stopLabel')} · ${durationLabel(holdRemaining(g) ?? 0)}`,
            onPress: () => store.getState().stopHold(),
          };
    }
    return {
      label: t('startHold', { time: durationLabel(sets[pending]?.sec ?? 30) }),
      onPress: () => store.getState().startHold(exIdx, pending),
    };
  }
  return { label: t('setDone'), onPress: () => store.getState().toggleSet(exIdx, pending) };
}

const styles = StyleSheet.create({
  logging: { fontSize: 12.5, fontWeight: '700', letterSpacing: 0.6 },
  manualChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 100,
    borderWidth: StyleSheet.hairlineWidth,
  },
  manualChipText: { fontSize: 13.5, fontWeight: '700' },
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ghostText: { fontSize: 14, fontWeight: '700' },
  noteBtn: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  circleBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  footerBtn: { paddingHorizontal: 12, paddingVertical: 10 },
  footerText: { fontSize: 13, fontWeight: '600' },
  footerBar: { width: 1, height: 12 },
  musclePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 100 },
  musclePillText: { fontSize: 12, fontWeight: '600' },
  swapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 100,
    borderWidth: StyleSheet.hairlineWidth,
  },
  swapPillText: { fontSize: 12, fontWeight: '600' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  status: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4 },
  barBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  strip: { paddingHorizontal: 20, paddingTop: 14 },
  stripLabel: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4 },
  stripAll: { fontSize: 11.5, fontWeight: '600' },
  mainAction: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  mainActionText: { fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 10 },
  topAction: { fontSize: 15, fontWeight: '600' },
  tiny: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  clock: { fontSize: 16, fontWeight: '800' },
  exHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nav: { fontSize: 34, fontWeight: '700', width: 30, textAlign: 'center' },
  exName: { fontSize: 26, fontWeight: '700' },
  exPos: { fontSize: 12, marginTop: 2 },
  exActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 10 },
  exActionText: { fontSize: 13, fontWeight: '600' },
  exActionBar: { width: 1, height: 12 },
  superset: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  supersetText: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8 },
  hintRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  hintLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4, marginRight: 8 },
  hintValue: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  hintHold: { fontSize: 11.5, fontWeight: '400' },
  colHead: { flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 6, paddingHorizontal: 4 },
  colLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  setRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 10 },
  kindTap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kindBadge: { fontSize: 9, fontWeight: '800', borderWidth: 1, borderRadius: 4, paddingHorizontal: 3, paddingVertical: 1 },
  setNum: { width: 28, fontSize: 15, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  stepSign: { fontSize: 18, fontWeight: '800' },
  stepVal: { fontSize: 16, fontWeight: '700', minWidth: 40, textAlign: 'center' },
  doneBox: { width: 32, height: 32, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  addSet: { marginTop: 16, height: 44, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  addSetText: { fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
});


/** Dart _setBadge's loop: how many sets up to and including `j` actually count. */
function workingUpTo(sets: readonly SessionSet[], j: number): number {
  let n = 0;
  for (let i = 0; i <= j && i < sets.length; i++) if (sets[i]!.kind !== SetKind.warmup) n++;
  return n;
}

/** Dart effortTag: "R2" when logging RIR, "@8" when logging RPE. */
function effortTag(rpe: number, usesRir: boolean): string {
  return usesRir ? `R${fmt(10 - rpe)}` : `@${fmt(rpe)}`;
}

/**
 * The rows under the exercise name: what you did last time, what to aim for
 * next, and how to load the bar. Ported from _exerciseHead/_plateRow in
 * lib/screens/session_screen.dart.
 */
function ExerciseHints({
  exIdx,
  exId,
  c,
  t,
}: {
  exIdx: number;
  exId: string;
  c: GymColors;
  t: TFunction;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  if (data == null) return null;
  // Dart: the LAST/NEXT rows hang off the history, while the plate row is
  // independent — it only needs a loadable bar for the next undone set.
  const last = lastSummaryFor(data, exId);
  const next = last == null ? null : nextTargetLabel(data, exId, t('repsCol'));
  const up = nextTarget(data, exId)?.up === true;

  const live = data.collections.live;
  const sets = live?.exercises[exIdx]?.sets ?? [];
  const nextSet = sets.find((x) => !x.done) ?? sets[sets.length - 1];
  const equipment = allExercises(data).find((e) => e.id === exId)?.equipment ?? '';
  const plates =
    nextSet == null || isRepsOnly(data, exId)
      ? null
      : plateHint(data, equipment, nextSet.weight, exId);

  if (last == null && plates == null) return null;

  return (
    <View style={{ marginBottom: 14 }}>
      {last != null ? (
        <View style={styles.hintRow}>
          <Text style={[styles.hintLabel, { color: c.textTertiary }]}>{t('last')}</Text>
          <Text numberOfLines={1} style={[styles.hintValue, { color: c.textSecondary }]}>
            {last}
          </Text>
        </View>
      ) : null}
      {next != null ? (
        <View style={styles.hintRow}>
          <Text style={[styles.hintLabel, { color: c.brass }]}>{t('nextTime')}</Text>
          <Text numberOfLines={1} style={[styles.hintValue, { color: up ? c.ember : c.textSecondary }]}>
            {next}
            {up ? null : (
              <Text style={[styles.hintHold, { color: c.textTertiary }]}> · {t('nextHold')}</Text>
            )}
          </Text>
        </View>
      ) : null}
      {plates != null ? (
        <View style={styles.hintRow}>
          <Ph name="circlesThree" size={13} color={c.textTertiary} />
          <Text numberOfLines={1} style={[styles.hintValue, { color: c.textTertiary, marginLeft: 7 }]}>
            {t('platesPerSide', { plates })}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
