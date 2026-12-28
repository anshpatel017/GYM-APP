import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT, useLocale } from '../i18n/useT';
import { localizedExerciseName, localizedExerciseSteps } from '../catalog/catalogI18n';
import { equipmentLabel, muscleLabel } from '../catalog/labels';
import { suggests } from '../catalog/library';
import { titleCase } from '../utils/format';
import { ExerciseArt, hasArt } from './ExerciseArt';
import { TinySwitch } from './prefs';
import { Ph } from '../icons/Ph';
import type { Exercise } from '../models/exercise';

/**
 * Port of showExercisePreview in lib/widgets/exercise_preview.dart: a quick
 * look at an exercise without leaving where you are — the art, its muscles
 * and kit, and how to do it. Flutter also plays a video you recorded and
 * lets you pin a step to a timestamp; that needs the native media store, so
 * this shows the drawn art instead.
 */
export function ExercisePreview({
  exercise,
  suggestions = false,
  onClose,
}: {
  exercise: Exercise;
  /** Dart's `suggestions` flag: add the suggest-in-workouts row at the foot. */
  suggestions?: boolean;
  onClose: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  if (data == null) return null;

  const ex = exercise;
  const name = localizedExerciseName(ex.id, locale, ex.name);
  const steps = localizedExerciseSteps(ex.id, locale, ex.steps);

  const meta = (label: string, value: string): React.JSX.Element => (
    <View style={{ flex: 1 }}>
      <Text style={[styles.metaLabel, { color: c.textTertiary }]}>{label.toUpperCase()}</Text>
      <Text numberOfLines={2} style={[styles.metaValue, { color: c.text }]}>
        {value}
      </Text>
    </View>
  );

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View
        pointerEvents="box-none"
        style={[styles.center, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
      >
        <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
          <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 24 }}>
            <View>
              {hasArt(ex.art) ? (
                <ExerciseArt slug={ex.art} size={250} radius={20} bordered={false} />
              ) : (
                <View style={[styles.noArt, { backgroundColor: c.bgRaised2 }]}>
                  <Ph name="barbell" size={34} color={c.textTertiary} />
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('cancel')}
                onPress={onClose}
                style={[styles.close, { backgroundColor: c.bgRaised, borderColor: c.border }]}
              >
                <Ph name="x" weight="bold" size={15} color={c.text} />
              </Pressable>
            </View>

            <View style={{ paddingHorizontal: 8, paddingTop: 20 }}>
              <Text style={[styles.name, { color: c.text }]}>{name}</Text>
              <View style={styles.metaRow}>
                {meta(t('primaryLabel'), muscleLabel(ex.primary, t))}
                {meta(
                  t('secondaryLabel'),
                  ex.secondary.length === 0 ? t('none') : ex.secondary.map((m) => muscleLabel(m, t)).join(', '),
                )}
                {meta(t('equipmentLabel'), equipmentLabel(ex.equipment, t))}
              </View>

              {steps.length > 0 ? (
                <>
                  <Text style={[styles.howTo, { color: c.text }]}>{titleCase(t('howTo'))}</Text>
                  {steps.map((step, i) => (
                    <View key={i} style={styles.step}>
                      <View style={[styles.num, { backgroundColor: c.emberSoft }]}>
                        <Text style={[styles.numText, { color: c.ember }]}>{i + 1}</Text>
                      </View>
                      <Text style={[styles.stepText, { color: c.textSecondary }]}>{step}</Text>
                    </View>
                  ))}
                </>
              ) : null}
            </View>
          </ScrollView>

          {suggestions ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('suggestInWorkouts')}
              onPress={() => store.getState().toggleSuggest(ex.id)}
              style={[styles.suggestRow, { borderTopColor: c.border }]}
            >
              <Ph name="sparkle" size={18} color={c.textSecondary} />
              <Text style={[styles.suggestLabel, { color: c.text }]}>{t('suggestInWorkouts')}</Text>
              <TinySwitch on={suggests(data, ex.id)} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)' },
  center: { ...StyleSheet.absoluteFillObject, paddingHorizontal: 16, justifyContent: 'center' },
  card: { flex: 1, borderRadius: 28, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  noArt: { height: 250, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  close: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 24, fontWeight: '800', lineHeight: 26.4 },
  metaRow: { flexDirection: 'row', gap: 18, marginTop: 16 },
  metaLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3 },
  metaValue: { fontSize: 14, fontWeight: '600', marginTop: 5 },
  howTo: { fontSize: 17, fontWeight: '700', marginTop: 24, marginBottom: 14 },
  step: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  numText: { fontSize: 12, fontWeight: '700' },
  stepText: { flex: 1, fontSize: 14, fontWeight: '500', lineHeight: 21 },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 18,
  },
  suggestLabel: { flex: 1, fontSize: 14, fontWeight: '600' },
});
