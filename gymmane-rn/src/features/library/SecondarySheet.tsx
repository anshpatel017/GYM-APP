import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { kMuscles } from '../../catalog/muscles';
import { muscleLabel } from '../../catalog/labels';
import { allExercises } from '../../catalog/library';
import { localizedExerciseName } from '../../catalog/catalogI18n';

/**
 * Port of _editSecondary in lib/screens/exercise_detail_screen.dart: which
 * other muscles an exercise works. RN loaded and saved `secondaryOverride`
 * but had no way to set it, so the catalog's list was final.
 */
export function SecondarySheet({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  useStore((s) => s.sessionRev); // redraw as the pills are tapped
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  if (data == null) return null;

  const ex = allExercises(data).find((e) => e.id === id);
  if (ex == null) return null;
  const overridden = store.getState().hasSecondaryOverride(id);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 16 }} />
        <Text style={[styles.title, { color: c.text }]}>
          {localizedExerciseName(ex.id, locale, ex.name)}
        </Text>
        <View style={{ height: 6 }} />
        <Text style={[styles.hint, { color: c.textSecondary }]}>{t('secondaryPickHint')}</Text>
        <View style={{ height: 16 }} />

        <ScrollView style={{ maxHeight: 340 }}>
          <View style={styles.wrap}>
            {kMuscles
              .filter((m) => m.id !== ex.primary)
              .map((m) => {
                const on = ex.secondary.includes(m.id);
                return (
                  <Pressable
                    key={m.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={muscleLabel(m.id, t)}
                    onPress={() =>
                      store
                        .getState()
                        .setSecondary(
                          id,
                          on ? ex.secondary.filter((s) => s !== m.id) : [...ex.secondary, m.id],
                        )
                    }
                    style={[styles.pill, { backgroundColor: on ? c.ember : c.bgRaised2 }]}
                  >
                    <Text style={[styles.pillText, { color: on ? c.onEmber : c.textSecondary }]}>
                      {muscleLabel(m.id, t)}
                    </Text>
                  </Pressable>
                );
              })}
          </View>
        </ScrollView>

        {/* Dart shows the reset only once the catalog's own list was changed. */}
        {overridden ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('alarmReset')}
            onPress={() => store.getState().resetSecondary(id)}
            style={styles.reset}
          >
            <Text style={[styles.resetText, { color: c.accent }]}>{t('alarmReset')}</Text>
          </Pressable>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { fontSize: 19, fontWeight: '700', textAlign: 'center' },
  hint: { fontSize: 12.5, fontWeight: '500', textAlign: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 100 },
  pillText: { fontSize: 12.5, fontWeight: '700' },
  reset: { height: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  resetText: { fontSize: 13, fontWeight: '600' },
});
