import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT, useLocale } from '../i18n/useT';
import { localizedExerciseName } from '../catalog/catalogI18n';
import { fullDate } from '../utils/dates';
import { durationLabel } from '../utils/num';
import { Units } from '../utils/units';
import { ConfirmSheet } from './kit';
import { Ph } from '../icons/Ph';
import type { LoggedSession } from '../models/workout';

/**
 * Editing a workout you already logged, from the day sheet in
 * progress_screen.dart: fix a rep count or a weight, add or drop a set, drop
 * an exercise, stretch the duration, or delete the whole thing. RN could do
 * none of this — a mistyped weight was permanent.
 */
export function SessionEditSheet({
  session,
  onClose,
}: {
  session: LoggedSession;
  onClose: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  useStore((s) => s.sessionRev); // redraw as the sets are edited
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmResume, setConfirmResume] = useState(false);
  const [dropEx, setDropEx] = useState<number | null>(null);
  if (data == null) return null;

  // An edit may have deleted the workout out from under us.
  if (!data.collections.sessions.includes(session)) return null;
  const units = new Units(data.settings);

  const step = (label: string, up: boolean, onPress: () => void): React.JSX.Element => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}
    >
      <Ph name={up ? 'plus' : 'minus'} weight="bold" size={12} color={c.text} />
    </Pressable>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 20 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>{fullDate(session.date, locale)}</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('allTimeTime')}
          onPress={() => store.getState().setSessionDuration(session, session.durationSec + 300)}
          style={styles.durationRow}
        >
          <Ph name="timer" size={15} color={c.textTertiary} />
          <Text style={[styles.duration, { color: c.textSecondary }]}>
            {durationLabel(session.durationSec)}
          </Text>
          <Text style={[styles.durationHint, { color: c.textTertiary }]}>+5m</Text>
        </Pressable>

        <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
          {session.exercises.map((ex, exIdx) => (
            <View key={`${ex.id}-${exIdx}`} style={[styles.exCard, { backgroundColor: c.bgRaised2 }]}>
              <View style={styles.exHead}>
                <Text numberOfLines={1} style={[styles.exName, { color: c.text }]}>
                  {localizedExerciseName(ex.id, locale, ex.name)}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('deleteExerciseTitle')}
                  onPress={() => setDropEx(exIdx)}
                  hitSlop={8}
                >
                  <Ph name="trash" size={15} color={c.textTertiary} />
                </Pressable>
              </View>

              {ex.sets.map((set, setIdx) => (
                <View key={setIdx} style={styles.setRow}>
                  <Text style={[styles.setNum, { color: c.textTertiary }]}>{setIdx + 1}</Text>
                  <View style={styles.cell}>
                    {step('reps down', false, () =>
                      store.getState().bumpLoggedReps(session, exIdx, setIdx, -1),
                    )}
                    <Text style={[styles.cellValue, { color: c.text }]}>{set.reps}</Text>
                    {step('reps up', true, () =>
                      store.getState().bumpLoggedReps(session, exIdx, setIdx, 1),
                    )}
                  </View>
                  <View style={styles.cell}>
                    {step('weight down', false, () =>
                      store.getState().bumpLoggedWeight(session, exIdx, setIdx, -1),
                    )}
                    <Text style={[styles.cellValue, { color: c.text }]}>
                      {units.weightValue(set.weight)}
                    </Text>
                    {step('weight up', true, () =>
                      store.getState().bumpLoggedWeight(session, exIdx, setIdx, 1),
                    )}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('delete')} ${setIdx + 1}`}
                    onPress={() => store.getState().removeLoggedSet(session, exIdx, setIdx)}
                    hitSlop={6}
                  >
                    <Ph name="x" size={13} color={c.textTertiary} />
                  </Pressable>
                </View>
              ))}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('addSet')}
                onPress={() => store.getState().addLoggedSet(session, exIdx)}
                style={[styles.addSet, { borderColor: c.border }]}
              >
                <Text style={[styles.addSetText, { color: c.accent }]}>{t('addSet')}</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>

        {/* Dart resumeLoggedSession: pull it back out and carry on with it. */}
        {data.collections.live == null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('continueWorkout')}
            onPress={() => setConfirmResume(true)}
            style={styles.deleteRow}
          >
            <Text style={[styles.deleteText, { color: c.accent }]}>{t('continueWorkout')}</Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('deleteWorkout')}
          onPress={() => setConfirmDelete(true)}
          style={styles.deleteRow}
        >
          <Text style={[styles.deleteText, { color: c.danger }]}>{t('deleteWorkout')}</Text>
        </Pressable>
      </View>

      <ConfirmSheet
        visible={confirmResume}
        title={t('continueWorkout')}
        body={t('continueWorkoutBody')}
        confirmLabel={t('continueWorkout')}
        cancelLabel={t('cancel')}
        onCancel={() => setConfirmResume(false)}
        onConfirm={() => {
          setConfirmResume(false);
          store.getState().resumeLoggedSession(session);
          onClose();
        }}
      />

      <ConfirmSheet
        visible={confirmDelete}
        title={t('deleteWorkout')}
        body={t('deleteWorkoutBody')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          store.getState().deleteSession(session);
          onClose();
        }}
      />

      <ConfirmSheet
        visible={dropEx != null}
        title={t('deleteExerciseTitle')}
        body={t('deleteWorkoutBody')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onCancel={() => setDropEx(null)}
        onConfirm={() => {
          const at = dropEx;
          setDropEx(null);
          if (at != null) store.getState().deleteLoggedExercise(session, at);
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    marginBottom: 12,
  },
  duration: { fontSize: 13, fontWeight: '600' },
  durationHint: { fontSize: 11, fontWeight: '700' },
  exCard: { borderRadius: 16, padding: 12, marginBottom: 10 },
  exHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  exName: { flex: 1, fontSize: 14.5, fontWeight: '700' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  setNum: { width: 16, fontSize: 12, fontWeight: '700' },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  cellValue: { fontSize: 14, fontWeight: '700', minWidth: 38, textAlign: 'center' },
  stepBtn: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  addSet: {
    marginTop: 8,
    height: 34,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSetText: { fontSize: 12, fontWeight: '700' },
  deleteRow: { height: 46, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  deleteText: { fontSize: 13.5, fontWeight: '700' },
});
