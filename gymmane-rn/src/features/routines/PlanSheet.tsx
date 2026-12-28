import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { PlannedSet, SetKind } from '../../models/workout';
import { Units } from '../../utils/units';
import { useT, useLocale } from '../../i18n/useT';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { routineSets } from '../../state/routineLogic';
import { setKindColor, setKindTag } from '../../theme/setKind';
import { isRepsOnly } from '../../stats/lastTime';
import { Ph } from '../../icons/Ph';

/**
 * The planned-set editor, ported from _planSheet / _planRow in
 * lib/screens/routine_edit_screen.dart: per-set kind, reps and weight, with
 * Auto meaning "carry on from last session".
 *
 * Cardio and time modes are not carried over yet — the RN port has no mode
 * overrides, so every exercise uses the reps/weight layout.
 */
export function PlanSheet({
  routineId,
  exerciseId,
  exerciseName,
  onClose,
}: {
  routineId: string;
  exerciseId: string;
  exerciseName: string;
  onClose: () => void;
}): React.JSX.Element | null {
  useStore((s) => s.sessionRev);
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();

  if (data == null) return null;
  const routine = data.collections.routines.find((r) => r.id === routineId);
  if (routine == null || !routine.exerciseIds.includes(exerciseId)) return null;

  const u = new Units(data.settings);
  const repsOnly = isRepsOnly(data, exerciseId);
  const stored = routine.plan[exerciseId] ?? [];
  const plan: PlannedSet[] =
    stored.length > 0
      ? stored
      : Array.from({ length: routineSets(routine, exerciseId) }, () => new PlannedSet());

  const save = (next: PlannedSet[]): void => {
    store.getState().setPlannedSets(routineId, exerciseId, next);
  };
  const edit = (i: number, p: PlannedSet): void => {
    const next = [...plan];
    next[i] = p;
    save(next);
  };

  let working = 0;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>
          {localizedExerciseName(exerciseId, locale, exerciseName)}
        </Text>
        <Text style={[styles.hint, { color: c.textSecondary }]}>
          {repsOnly ? t('planHintReps') : t('planSetsHint')}
        </Text>

        <View style={styles.header}>
          <Text style={[styles.headLabel, { color: c.textTertiary, width: 40, textAlign: 'center' }]}>
            {t('setCol')}
          </Text>
          <Text style={[styles.headLabel, { color: c.textTertiary, flex: 1, textAlign: 'center' }]}>
            {t('repsCol')}
          </Text>
          {repsOnly ? null : (
            <Text style={[styles.headLabel, { color: c.textTertiary, flex: 1, textAlign: 'center' }]}>
              {t('weightCol', { unit: u.units.toUpperCase() })}
            </Text>
          )}
          <View style={{ width: 30 }} />
        </View>

        <ScrollView style={{ maxHeight: 320 }}>
          {plan.map((p, i) => {
            const number = p.kind === SetKind.warmup ? 0 : ++working;
            return (
              <PlanRow
                key={i}
                p={p}
                i={i}
                number={number}
                repsOnly={repsOnly}
                units={u}
                t={t}
                onEdit={edit}
                onRemove={() => save(plan.filter((_, j) => j !== i))}
              />
            );
          })}
        </ScrollView>

        <View style={styles.actions}>
          <GhostButton
            icon="plus"
            label={t('addSet').replace(/^\+\s*/, '')}
            onPress={() => {
              const lastWorking = [...plan].reverse().find((p) => p.kind !== SetKind.warmup) ?? new PlannedSet();
              save([...plan, lastWorking.copyWith({ kind: SetKind.normal })]);
            }}
          />
          <GhostButton
            icon="fire"
            label={t('addWarmup')}
            onPress={() => save([new PlannedSet(10, null, SetKind.warmup), ...plan])}
          />
        </View>

        {stored.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => save([])} style={styles.clear}>
            <Text style={[styles.clearText, { color: c.accent }]}>{t('clearPlan')}</Text>
          </Pressable>
        ) : null}
      </View>
    </Modal>
  );
}

function PlanRow({
  p,
  i,
  number,
  repsOnly,
  units,
  t,
  onEdit,
  onRemove,
}: {
  p: PlannedSet;
  i: number;
  number: number;
  repsOnly: boolean;
  units: Units;
  t: (k: string, a?: Record<string, string | number>) => string;
  onEdit: (i: number, p: PlannedSet) => void;
  onRemove: () => void;
}): React.JSX.Element {
  const c = useTheme();
  const tag = setKindTag(p.kind);
  const badge = p.kind === SetKind.warmup ? tag : tag === '' ? String(number) : `${number}·${tag}`;

  // Dart: tapping the badge cycles normal <-> warm-up inside a plan.
  const cycleKind = (): void =>
    onEdit(i, p.copyWith({ kind: p.kind === SetKind.warmup ? SetKind.normal : SetKind.warmup }));

  const step = units.weightStep;
  const shownWeight = p.weightKg == null ? null : units.toDisplayWeight(p.weightKg);

  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`set ${number}`} onPress={cycleKind} style={styles.badge}>
        <Text style={[styles.badgeText, { color: setKindColor(c, p.kind) }]}>{badge}</Text>
      </Pressable>

      <Cell
        value={p.reps == null ? t('autoValue') : String(p.reps)}
        onDec={() => onEdit(i, p.copyWith({ reps: Math.max(1, (p.reps ?? 10) - 1) }))}
        onInc={() => onEdit(i, p.copyWith({ reps: Math.min(999, (p.reps ?? 10) + 1) }))}
      />

      {repsOnly ? null : (
        <Cell
          value={shownWeight == null ? t('autoValue') : units.weightValue(p.weightKg ?? 0)}
          onDec={() => {
            const next = (shownWeight ?? 0) - step;
            onEdit(i, next <= 0 ? p.copyWith({ autoWeight: true }) : p.copyWith({ weightKg: units.fromDisplayWeight(next) }));
          }}
          onInc={() => {
            const next = shownWeight == null ? step * 8 : shownWeight + step;
            onEdit(i, p.copyWith({ weightKg: units.fromDisplayWeight(next) }));
          }}
        />
      )}

      <Pressable accessibilityRole="button" accessibilityLabel="remove set" onPress={onRemove} hitSlop={6} style={styles.remove}>
        <Ph name="x" size={14} color={c.textTertiary} />
      </Pressable>
    </View>
  );
}

function Cell({
  value,
  onDec,
  onInc,
}: {
  value: string;
  onDec: () => void;
  onInc: () => void;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={styles.cell}>
      <Pressable onPress={onDec} hitSlop={4} style={[styles.cellBtn, { backgroundColor: c.bgRaised2 }]}>
        <Ph name="minus" weight="bold" size={12} color={c.text} />
      </Pressable>
      <Text numberOfLines={1} style={[styles.cellValue, { color: c.text }]}>
        {value}
      </Text>
      <Pressable onPress={onInc} hitSlop={4} style={[styles.cellBtn, { backgroundColor: c.bgRaised2 }]}>
        <Ph name="plus" weight="bold" size={12} color={c.text} />
      </Pressable>
    </View>
  );
}

function GhostButton({
  icon,
  label,
  onPress,
}: {
  icon: 'plus' | 'fire';
  label: string;
  onPress: () => void;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.ghost, { borderColor: c.border }]}
    >
      <Ph name={icon} size={14} color={c.textSecondary} />
      <Text style={[styles.ghostText, { color: c.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

/** Convenience for the editor: open the sheet for one exercise. */
export function usePlanSheet(): {
  open: (exId: string, name: string) => void;
  sheet: { exId: string; name: string } | null;
  close: () => void;
} {
  const [sheet, setSheet] = useState<{ exId: string; name: string } | null>(null);
  return {
    sheet,
    open: (exId, name) => setSheet({ exId, name }),
    close: () => setSheet(null),
  };
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 18 },
  title: { fontSize: 19, fontWeight: '800' },
  hint: { fontSize: 12, fontWeight: '500', lineHeight: 17, marginTop: 4 },
  header: { flexDirection: 'row', alignItems: 'center', marginTop: 16, marginBottom: 8, gap: 6 },
  headLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5 },
  badge: { width: 40, alignItems: 'center' },
  badgeText: { fontSize: 15, fontWeight: '700' },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  cellBtn: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cellValue: { fontSize: 13, fontWeight: '700', minWidth: 44, textAlign: 'center' },
  remove: { width: 30, alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  ghost: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 44,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ghostText: { fontSize: 12.5, fontWeight: '700', letterSpacing: 0.3 },
  clear: { height: 44, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: 13, fontWeight: '600' },
});
