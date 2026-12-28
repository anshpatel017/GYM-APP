import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { planIdsOn, routineGroups, routineTitle, routinesInGroup } from '../../state/routineLogic';
import { weekdayName } from '../../utils/dates';
import { titleCase } from '../../utils/format';
import { Ph } from '../../icons/Ph';

/**
 * Port of _pickRoutine in lib/screens/routines_screen.dart: which routine a
 * weekday runs. With multi-plan on, each tap adds or drops one and the sheet
 * stays open; otherwise the first tap sets it and closes.
 */
export function DayPlanSheet({
  weekday,
  onClose,
}: {
  weekday: number;
  onClose: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  useStore((s) => s.sessionRev);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  if (data == null) return null;

  const routines = [
    ...routineGroups(data).flatMap((g) => routinesInGroup(data, g)),
    ...routinesInGroup(data, ''),
  ];
  const on = planIdsOn(data, weekday);
  const multi = data.settings.multiPlan;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 16 }} />
        <Text style={[styles.title, { color: c.text }]}>
          {titleCase(t('setDay', { day: weekdayName(weekday, locale).toUpperCase() }))}
        </Text>
        {multi ? (
          <>
            <View style={{ height: 4 }} />
            <Text style={[styles.hint, { color: c.textSecondary }]}>{t('multiPlanHint')}</Text>
          </>
        ) : null}
        <View style={{ height: 14 }} />

        <ScrollView style={{ maxHeight: 420 }}>
          <Option
            c={c}
            label={t('restDayShort')}
            icon="moonStars"
            selected={on.length === 0}
            onPress={() => {
              store.getState().assignRoutineToDay(weekday, null);
              onClose();
            }}
          />
          {routines.map((r) => (
            <Option
              key={r.id}
              c={c}
              label={routineTitle(r, t('newRoutineName'))}
              detail={r.group === '' ? undefined : r.group}
              selected={on.includes(r.id)}
              onPress={() => {
                if (multi) {
                  store.getState().togglePlanDay(weekday, r.id);
                  return;
                }
                store.getState().assignRoutineToDay(weekday, r.id);
                onClose();
              }}
            />
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Option({
  c,
  label,
  detail,
  icon,
  selected,
  onPress,
}: {
  c: ReturnType<typeof useTheme>;
  label: string;
  detail?: string;
  icon?: 'moonStars';
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.option, { backgroundColor: c.bgRaised2, borderColor: selected ? c.ember : 'transparent' }]}
    >
      {icon != null ? (
        <>
          <Ph name={icon} size={16} color={c.textSecondary} />
          <View style={{ width: 10 }} />
        </>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[styles.optionLabel, { color: c.text }]}>
          {label}
        </Text>
        {detail != null ? (
          <Text numberOfLines={1} style={[styles.optionDetail, { color: c.textTertiary }]}>
            {detail}
          </Text>
        ) : null}
      </View>
      {selected ? <Ph name="check" weight="bold" size={15} color={c.ember} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  hint: { fontSize: 12.5, fontWeight: '500', textAlign: 'center' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1.4,
  },
  optionLabel: { fontSize: 14.5, fontWeight: '600' },
  optionDetail: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
});
