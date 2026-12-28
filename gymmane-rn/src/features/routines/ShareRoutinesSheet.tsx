import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { planIdsOn, routineGroups, routineTitle, routinesInGroup } from '../../state/routineLogic';
import { Ph } from '../../icons/Ph';
import type { Routine } from '../../models/workout';
import { sharePlan } from './sharePlan';
import { showToast } from '../../state/toast';

/**
 * Port of `_shareMenu` in lib/screens/routines_screen.dart, reached from the
 * share action in the header: send the whole week, or any single routine.
 *
 * It was missing entirely — the header had only Import, so the only way to
 * share was one routine at a time from inside its editor, and there was no
 * way at all to send the week.
 *
 * Dart's ordering for the week is worth keeping: the routines actually on a
 * day go first, the rest follow, and a week with nothing scheduled falls back
 * to every routine — so "share my week" is never an empty file.
 */
export function ShareRoutinesSheet({ onClose }: { onClose: () => void }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  if (data == null) return null;

  const all = data.collections.routines;
  const grouped: Routine[] = [
    ...routineGroups(data).flatMap((g) => routinesInGroup(data, g)),
    ...routinesInGroup(data, ''),
  ];

  const plannedIds = new Set<string>();
  for (let d = 1; d <= 7; d++) for (const id of planIdsOn(data, d)) plannedIds.add(id);
  const planned = all.filter((r) => plannedIds.has(r.id));
  const week =
    planned.length === 0 ? all : [...planned, ...all.filter((r) => !plannedIds.has(r.id))];

  const send = (list: readonly Routine[], title?: string): void => {
    onClose();
    void sharePlan(data, list, t('newRoutineName'), title).then((file) => {
      if (file != null) showToast({ title: file, icon: 'shareNetwork', accent: 'sage' });
    });
  };

  const row = (
    key: string,
    icon: 'calendarDots' | 'listChecks',
    title: string,
    hint: string,
    onPress: () => void,
  ): React.JSX.Element => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={[styles.row, { backgroundColor: c.bgRaised2 }]}
    >
      <View style={[styles.badge, { backgroundColor: c.emberSoft }]}>
        <Ph name={icon} size={19} color={c.ember} />
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[styles.rowTitle, { color: c.text }]}>
          {title}
        </Text>
        <Text numberOfLines={2} style={[styles.rowHint, { color: c.textSecondary }]}>
          {hint}
        </Text>
      </View>
      <Ph name="shareNetwork" size={16} color={c.textSecondary} />
    </Pressable>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ paddingTop: 18 }}>
          {row('week', 'calendarDots', t('shareWeek'), t('shareWeekHint'), () =>
            send(week, t('weeklyPlan')),
          )}
          <View style={{ height: 6 }} />
          <Text style={[styles.label, { color: c.textTertiary }]}>
            {t('shareRoutine').toUpperCase()}
          </Text>
          <View style={{ height: 8 }} />
          {grouped.map((r) =>
            row(
              r.id,
              'listChecks',
              routineTitle(r, t('newRoutineName')),
              [r.group, t('exerciseCount', { n: r.exerciseIds.length })]
                .filter((s) => s.length > 0)
                .join(' · '),
              () => send([r]),
            ),
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: 16,
  },
  badge: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14, fontWeight: '600' },
  rowHint: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
});
