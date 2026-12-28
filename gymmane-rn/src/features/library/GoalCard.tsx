import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { PrKind } from '../../models/workout';
import { Units } from '../../utils/units';
import { shortDate } from '../../utils/dates';
import { goalBest, goalDaysLeft, goalKind, goalProgress } from '../../stats/goals';
import { Ph } from '../../icons/Ph';

/**
 * The per-exercise goal, ported from _goalCard in exercise_detail_screen.dart:
 * a target with an optional deadline, the current best against it, and how
 * long is left. Flutter picks the target on a ruler; here it is a stepper.
 */
export function GoalCard({ exerciseId }: { exerciseId: string }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(0);

  if (data == null) return null;
  const goal = data.settings.exerciseGoals[exerciseId] ?? null;
  const units = new Units(data.settings);
  const kind = goalKind(data, exerciseId);
  const best = goalBest(data, exerciseId);

  const label = (v: number): string =>
    kind === PrKind.reps ? t('repCount', { n: Math.round(v) }) : units.weightLabel(v);

  // Dart seeds a new goal just above what you have already done.
  const step = kind === PrKind.reps ? 1 : units.weightStep;
  const seed = Math.max(step, Math.round((best || step * 4) / step) * step + step);

  const startEditing = (): void => {
    setDraft(goal?.target ?? seed);
    setEditing(true);
  };

  if (goal == null && !editing) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('goalSet')}
        onPress={startEditing}
        style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }]}
      >
        <Ph name="target" size={18} color={c.textSecondary} />
        <Text style={[styles.setGoal, { color: c.text }]}>{t('goalSet')}</Text>
      </Pressable>
    );
  }

  if (editing) {
    return (
      <View style={[styles.card, styles.column, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
        <Text style={[styles.label, { color: c.textTertiary }]}>{t('goal')}</Text>
        <View style={styles.stepper}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="goal down"
            onPress={() => setDraft((v) => Math.max(step, v - step))}
            style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}
          >
            <Ph name="minus" weight="bold" size={14} color={c.text} />
          </Pressable>
          <Text style={[styles.draft, { color: c.text }]}>{label(draft)}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="goal up"
            onPress={() => setDraft((v) => v + step)}
            style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}
          >
            <Ph name="plus" weight="bold" size={14} color={c.text} />
          </Pressable>
        </View>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('save')}
            onPress={() => {
              store.getState().setExerciseGoal(exerciseId, draft, goal?.due ?? null);
              setEditing(false);
            }}
            style={[styles.save, { backgroundColor: c.accent }]}
          >
            <Text style={[styles.saveText, { color: c.bg }]}>{t('save')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('cancel')}
            onPress={() => setEditing(false)}
            style={styles.cancel}
          >
            <Text style={[styles.cancelText, { color: c.textSecondary }]}>{t('cancel')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // The two branches above cover every goal-less case; this keeps the
  // narrowing explicit rather than leaning on a non-null assertion.
  if (goal == null) return null;

  const progress = goalProgress(data, exerciseId);
  const reached = best >= goal.target;
  const days = goal.due == null ? null : goalDaysLeft(goal.due);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('goal')}
      onPress={startEditing}
      style={[styles.card, styles.column, { backgroundColor: c.bgRaised, borderColor: reached ? c.sage : c.border }]}
    >
      <View style={styles.row}>
        <Text style={[styles.label, { color: c.textTertiary, flex: 1 }]}>{t('goal')}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('goalRemove')}
          onPress={() => store.getState().clearExerciseGoal(exerciseId)}
          hitSlop={8}
        >
          <Ph name="x" size={14} color={c.textTertiary} />
        </Pressable>
      </View>

      <Text style={[styles.value, { color: c.text }]}>
        {label(best)}
        <Text style={[styles.target, { color: c.textSecondary }]}> / {label(goal.target)}</Text>
      </Text>

      <View style={[styles.track, { backgroundColor: c.mutedFill }]}>
        <View
          style={[styles.fill, { backgroundColor: reached ? c.sage : c.accent, width: `${progress * 100}%` }]}
        />
      </View>

      <Text style={[styles.meta, { color: reached ? c.sage : c.textTertiary }]}>
        {reached
          ? t('goalReached')
          : days == null
            ? t('goalNoDeadline')
            : days < 0
              ? t('goalOverdue')
              : `${t('goalDaysLeft', { n: days })} · ${shortDate(goal.due as Date, locale)}`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    marginTop: 12,
  },
  column: { flexDirection: 'column', alignItems: 'stretch', gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  setGoal: { fontSize: 13.5, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  value: { fontSize: 22, fontWeight: '800', marginTop: 8 },
  target: { fontSize: 14, fontWeight: '600' },
  track: { height: 6, borderRadius: 3, marginTop: 10, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  meta: { fontSize: 12, fontWeight: '600', marginTop: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 12 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  draft: { fontSize: 20, fontWeight: '800', minWidth: 110, textAlign: 'center' },
  save: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  saveText: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  cancel: { height: 44, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  cancelText: { fontSize: 13, fontWeight: '700' },
});
