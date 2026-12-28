import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { routineTitle, routinesOn } from '../../state/routineLogic';
import { PrimaryButton } from '../../components/kit';
import { Ic, SvgPathIcon } from '../../icons/Ic';

/**
 * Port of _nextRoutineCard in lib/screens/session_screen.dart: when the day
 * has another routine still to do, the finish screen offers to start it
 * straight away.
 */
export function NextRoutineCard(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  useStore((s) => s.sessionRev);
  const c = useTheme();
  const t = useT();
  const next = store.getState().nextRoutineToday();
  if (data == null || next == null) return null;

  const today = routinesOn(data, new Date());
  const detail = [
    t('exerciseCount', { n: next.exerciseIds.length }),
    ...(today.length > 1
      ? [t('routineOfDay', { n: today.findIndex((r) => r.id === next.id) + 1, total: today.length })]
      : []),
  ].join(' · ');

  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.accent }]}>
      <Text style={[styles.kicker, { color: c.accent }]}>{t('nextToday').toUpperCase()}</Text>
      <View style={{ height: 7 }} />
      <Text numberOfLines={2} style={[styles.title, { color: c.text }]}>
        {routineTitle(next, t('newRoutineName'))}
      </Text>
      <View style={{ height: 5 }} />
      <Text style={[styles.detail, { color: c.textSecondary }]}>{detail}</Text>
      <View style={{ height: 16 }} />
      <PrimaryButton
        label={t('startWorkout')}
        height={52}
        icon={<SvgPathIcon paths={Ic.play} size={15} color={c.onEmber} />}
        onPress={() => store.getState().startNextRoutine()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1.2,
    paddingHorizontal: 20,
    paddingVertical: 18,
    marginTop: 16,
  },
  kicker: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.4 },
  title: { fontSize: 22, fontWeight: '800', lineHeight: 25 },
  detail: { fontSize: 13, fontWeight: '500' },
});
