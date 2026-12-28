import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';
import { setupSteps, type SetupRoute } from '../../stats/setup';

/**
 * Dart _setupCard: a four-item checklist that walks a new account through
 * filling the page. A done step is greyed and inert; an open one taps through.
 */
export function SetupCard(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();
  if (data == null) return null;

  const steps = setupSteps(data);

  const go = (route: SetupRoute): void => {
    const st = store.getState();
    if (route === 'train') st.startWorkout();
    else if (route === 'measures') st.goMeasures();
    else st.goTimeline(); // Dart sends both weight and photo here
  };

  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
      <Text style={[styles.title, { color: c.text }]}>{t('setupTitle')}</Text>
      <Text style={[styles.hint, { color: c.textTertiary }]}>{t('setupHint')}</Text>
      {steps.map((step) => (
        <Pressable
          key={step.route}
          accessibilityRole="button"
          accessibilityLabel={t(step.labelKey)}
          accessibilityState={{ checked: step.done }}
          disabled={step.done}
          onPress={() => go(step.route)}
          style={styles.row}
        >
          <Ph
            name={step.done ? 'checkCircle' : 'circleDashed'}
            weight={step.done ? 'fill' : 'regular'}
            size={17}
            color={step.done ? c.sage : c.textTertiary}
          />
          <Text style={[styles.label, { color: step.done ? c.textTertiary : c.text }]}>
            {t(step.labelKey)}
          </Text>
          {step.done ? null : <Ph name="caretRight" weight="bold" size={13} color={c.textTertiary} />}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
    paddingBottom: 3,
    paddingHorizontal: 18,
    marginTop: 12,
  },
  title: { fontSize: 15.5 },
  hint: { fontSize: 12, fontWeight: '500', lineHeight: 16.8, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingBottom: 13, marginTop: 10 },
  label: { flex: 1, fontSize: 13, fontWeight: '500' },
});
