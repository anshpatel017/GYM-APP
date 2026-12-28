import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { ConfirmSheet } from '../../components/kit';
import { Ph } from '../../icons/Ph';
import { routineTitle } from '../../state/routineLogic';
import { titleCase } from '../../utils/format';
import { sharePlan } from './sharePlan';
import { showToast } from '../../state/toast';

type Icon = 'pencilSimple' | 'play' | 'shareNetwork' | 'copy' | 'trash';

/**
 * Port of `showRoutineMenu` in lib/screens/routines_screen.dart — the sheet
 * behind the ⋮ on a routine folder: edit it, start it, share it, duplicate it
 * or delete it.
 *
 * It was missing: the ⋮ opened the editor directly, which made Duplicate
 * unreachable (the store action existed with no caller) and left Share and
 * Start reachable only from inside the editor. Dart's Start option is hidden
 * for an empty routine, and Delete asks first, as it does here.
 */
export function RoutineMenuSheet({
  routineId,
  onClose,
}: {
  routineId: string;
  onClose: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  if (data == null) return null;

  const routine = data.collections.routines.find((r) => r.id === routineId);
  if (routine == null) return null;
  const name = routineTitle(routine, t('newRoutineName'));
  const n = routine.exerciseIds.length;

  const option = (
    label: string,
    icon: Icon,
    onPress: () => void,
    danger = false,
  ): React.JSX.Element => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.option, { backgroundColor: c.bgRaised2 }]}
    >
      <Ph name={icon} size={16} color={danger ? c.danger : c.textSecondary} />
      <Text style={[styles.optionLabel, { color: danger ? c.danger : c.text }]}>{label}</Text>
    </Pressable>
  );

  const share = (): void => {
    onClose();
    void sharePlan(data, [routine], t('newRoutineName')).then((file) => {
      if (file != null) {
        showToast({ title: file, icon: 'shareNetwork', accent: 'sage' });
      }
    });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 16 }} />
        <Text numberOfLines={1} style={[styles.title, { color: c.text }]}>
          {name}
        </Text>
        <View style={{ height: 4 }} />
        <Text style={[styles.sub, { color: c.textSecondary }]}>{t('exerciseCount', { n })}</Text>
        <View style={{ height: 14 }} />

        {option(t('editEntry'), 'pencilSimple', () => {
          onClose();
          store.getState().openRoutine(routine.id);
        })}
        {/* Dart hides Start for a routine with nothing in it. */}
        {n > 0
          ? option(titleCase(t('startWorkout')), 'play', () => {
              onClose();
              store.getState().startRoutineSession(routine.id);
            })
          : null}
        {option(t('shareRoutine'), 'shareNetwork', share)}
        {option(t('duplicateRoutine'), 'copy', () => {
          onClose();
          store.getState().duplicateRoutine(routine.id);
        })}
        {option(t('delete'), 'trash', () => setConfirming(true), true)}
      </View>

      <ConfirmSheet
        visible={confirming}
        title={t('deleteRoutine')}
        body={name}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          store.getState().deleteRoutine(routine.id);
          onClose();
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
  },
  optionLabel: { fontSize: 14.5, fontWeight: '600' },
});
