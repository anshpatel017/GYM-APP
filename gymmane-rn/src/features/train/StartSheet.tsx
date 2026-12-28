import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, type TFunction } from '../../i18n/useT';
import { routineGroups, routinesInGroup, routineTitle, routinesOn } from '../../state/routineLogic';
import { type Routine } from '../../models/workout';
import { Ph, type PhName } from '../../icons/Ph';
import { longDate } from '../../utils/dates';

/**
 * The pre-workout sheet, ported from lib/screens/start_sheet.dart: today's
 * planned routine(s) up top, your other routines below, then the two
 * start-from-scratch options.
 */
export function StartSheet({
  onClose,
  day,
}: {
  onClose: () => void;
  /** Dart showStartSheet(day:): logging a workout for a day gone by. */
  day?: Date;
}): React.JSX.Element | null {
  useStore((s) => s.sessionRev);
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();

  if (data == null) return null;
  const today = new Date();
  const on = day ?? today;
  const planned = routinesOn(data, on).filter((r) => r.exerciseIds.length > 0);
  const plannedIds = new Set(planned.map((r) => r.id));
  const others = [
    ...routineGroups(data).flatMap((g) => routinesInGroup(data, g)),
    ...routinesInGroup(data, ''),
  ].filter((r) => !plannedIds.has(r.id) && r.exerciseIds.length > 0);

  const go = (action: () => void): void => {
    onClose();
    action();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          { backgroundColor: c.bgRaised, borderColor: c.border, paddingBottom: insets.bottom + 18 },
        ]}
      >
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>
          {day == null ? t('startTitle') : t('logTitle')}
        </Text>
        <Text style={[styles.date, { color: c.textSecondary }]}>{longDate(on)}</Text>
        {day == null ? null : (
          <Text style={[styles.date, { color: c.textTertiary }]}>{t('logHint')}</Text>
        )}

        <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingTop: 18 }}>
          {planned.map((r) => (
            <PlannedCard key={r.id} r={r} c={c} t={t} onPress={() => go(() => store.getState().startRoutineSession(r.id, day))} />
          ))}

          {others.length > 0 ? (
            <>
              <Label c={c}>{t('yourRoutines')}</Label>
              {others.map((r) => (
                <RoutineRow key={r.id} r={r} c={c} t={t} onPress={() => go(() => store.getState().startRoutineSession(r.id, day))} />
              ))}
              <View style={{ height: 6 }} />
            </>
          ) : null}

          <Label c={c}>{t('orStartFrom')}</Label>
          <Option
            c={c}
            icon="listPlus"
            label={t('pickExercisesOption')}
            onPress={() => go(() => store.getState().startPicking(day))}
          />
          <View style={{ height: 8 }} />
          <Option
            c={c}
            icon="person"
            label={t('chooseFocusOption')}
            onPress={() => go(() => store.getState().startWorkout(undefined, day))}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}

function Label({ c, children }: { c: ReturnType<typeof useTheme>; children: React.ReactNode }): React.JSX.Element {
  return <Text style={[styles.label, { color: c.textTertiary }]}>{String(children).toUpperCase()}</Text>;
}

function PlannedCard({
  r,
  c,
  t,
  onPress,
}: {
  r: Routine;
  c: ReturnType<typeof useTheme>;
  t: TFunction;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={routineTitle(r, t('newRoutineName'))}
      onPress={onPress}
      style={[styles.plannedCard, { backgroundColor: c.emberSoft, borderColor: c.ember }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.kicker, { color: c.brass }]}>{t('todaysRoutine')}</Text>
        <Text numberOfLines={1} style={[styles.plannedName, { color: c.text }]}>
          {routineTitle(r, t('newRoutineName'))}
        </Text>
        <Text style={[styles.count, { color: c.textSecondary }]}>
          {t('exerciseCount', { n: r.exerciseIds.length })}
        </Text>
      </View>
      <View style={[styles.playCircle, { backgroundColor: c.ember }]}>
        <Ph name="play" weight="fill" size={18} color={c.onEmber} />
      </View>
    </Pressable>
  );
}

function RoutineRow({
  r,
  c,
  t,
  onPress,
}: {
  r: Routine;
  c: ReturnType<typeof useTheme>;
  t: TFunction;
  onPress: () => void;
}): React.JSX.Element {
  const name = routineTitle(r, t('newRoutineName'));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={[styles.row, { backgroundColor: c.bgRaised2, borderColor: c.border }]}
    >
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[styles.rowName, { color: c.text }]}>
          {r.group === '' ? name : `${r.group} · ${name}`}
        </Text>
        <Text style={[styles.rowCount, { color: c.textTertiary }]}>
          {t('exerciseCount', { n: r.exerciseIds.length })}
        </Text>
      </View>
      <Ph name="play" weight="fill" size={14} color={c.textSecondary} />
    </Pressable>
  );
}

function Option({
  c,
  icon,
  label,
  onPress,
}: {
  c: ReturnType<typeof useTheme>;
  icon: PhName;
  label: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.option, { backgroundColor: c.bgRaised2, borderColor: c.border }]}
    >
      <Ph name={icon} size={19} color={c.textSecondary} />
      <Text style={[styles.optionLabel, { color: c.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  title: { fontSize: 21, fontWeight: '700' },
  date: { fontSize: 12.5, fontWeight: '500', marginTop: 4 },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, marginLeft: 4, marginBottom: 8 },
  plannedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    marginBottom: 10,
  },
  kicker: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2 },
  plannedName: { fontSize: 18, fontWeight: '700', marginTop: 6 },
  count: { fontSize: 12.5, fontWeight: '500', marginTop: 2 },
  playCircle: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 8,
  },
  rowName: { fontSize: 14.5, fontWeight: '600' },
  rowCount: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  optionLabel: { fontSize: 14.5, fontWeight: '600', flex: 1 },
});
