import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { routineGroups, routineTitle, routinesInGroup } from '../../state/routineLogic';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { kExerciseById } from '../../catalog/exercises';
import { titleCase } from '../../utils/format';
import { Ph } from '../../icons/Ph';

/**
 * Dart `_pickRoutine` in lib/screens/exercise_detail_screen.dart: which
 * routine this exercise should join, with a first option that makes a new
 * one. Picking opens that routine's editor, as Dart's
 * `addToRoutineAndEdit` does, so you land where you can set its sets.
 *
 * A routine that already has the exercise is marked rather than hidden —
 * Dart shows "Already in this routine" and leaves it tappable, which is how
 * you jump to the routine it is already in.
 */
export function AddToRoutineSheet({
  exerciseId,
  onClose,
}: {
  exerciseId: string;
  onClose: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  if (data == null) return null;

  const exercise =
    kExerciseById.get(exerciseId) ??
    data.collections.custom.find((e) => e.id === exerciseId) ??
    null;
  const name = localizedExerciseName(exerciseId, locale, exercise?.name ?? '');

  const routines = [
    ...routineGroups(data).flatMap((g) => routinesInGroup(data, g)),
    ...routinesInGroup(data, ''),
  ];

  const pick = (routineId: string | null): void => {
    onClose();
    store.getState().addToRoutineAndEdit(routineId, exerciseId);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 16 }} />
        <Text style={[styles.title, { color: c.text }]}>{titleCase(t('addToRoutine'))}</Text>
        <Text numberOfLines={1} style={[styles.sub, { color: c.textSecondary }]}>
          {name}
        </Text>
        <View style={{ height: 14 }} />

        <ScrollView style={{ maxHeight: 420 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('newRoutineName')}
            onPress={() => pick(null)}
            style={[styles.option, { backgroundColor: c.bgRaised2, borderColor: 'transparent' }]}
          >
            <Ph name="plus" size={16} color={c.textSecondary} />
            <Text style={[styles.optionLabel, { color: c.text }]}>{t('newRoutineName')}</Text>
          </Pressable>

          {routines.map((r) => {
            const has = r.exerciseIds.includes(exerciseId);
            const detail = has ? t('alreadyInRoutine') : r.group;
            return (
              <Pressable
                key={r.id}
                accessibilityRole="button"
                accessibilityState={{ selected: has }}
                accessibilityLabel={routineTitle(r, t('newRoutineName'))}
                onPress={() => pick(r.id)}
                style={[
                  styles.option,
                  { backgroundColor: c.bgRaised2, borderColor: has ? c.ember : 'transparent' },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[styles.optionLabel, { color: c.text }]}>
                    {routineTitle(r, t('newRoutineName'))}
                  </Text>
                  {detail.length > 0 ? (
                    <Text numberOfLines={1} style={[styles.optionDetail, { color: c.textTertiary }]}>
                      {detail}
                    </Text>
                  ) : null}
                </View>
                {has ? <Ph name="check" weight="bold" size={15} color={c.ember} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center', marginTop: 4 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1.4,
  },
  optionLabel: { fontSize: 14.5, fontWeight: '600' },
  optionDetail: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
});
