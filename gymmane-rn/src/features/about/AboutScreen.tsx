import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { Card, ScreenHeader, SectionLabel } from '../../components/kit';
import { kExercises } from '../../catalog/exercises';
import { useT } from '../../i18n/useT';
import { sentenceCase } from '../../utils/format';
import { Ph } from '../../icons/Ph';

const AUTHOR_URL = 'https://github.com/InlitX';
const REPO_URL = 'https://github.com/InlitX/GymMane';
const VERSION = '1.4.0';

// [titleKey, why]. Titles come from the ARB keys (exact English match); the "why"
// descriptions are paraphrased and kept inline.
const HIGHLIGHTS: Array<[string, string]> = [
  ['freeForever', 'No subscription, no ads, nothing locked behind a paywall.'],
  ['fullyOffline', 'Workout data syncs with your gym account. Progress photos stay private on this device.'],
  ['yoursToTake', 'Export it to CSV whenever you like, and delete it all in one tap.'],
];
const INSIDE: Array<[string, string]> = [
  ['exercisesInside', 'A full catalog with muscles, equipment and how-to steps.'],
  ['calculatorsInside', '1RM, plates, BMI, calories, body fat, FFMI, warm-up, RPE load, DOTS and Wilks.'],
  ['mathInside', 'Volume, records and streaks come from your own sets. Nothing here is decoration.'],
];

/** About, ported from lib/screens/about_screen.dart. Keeps the required attribution + licence. */
export function AboutScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const open = (url: string): void => {
    void Linking.openURL(url);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <ScreenHeader title={t('about')} onBack={() => store.getState().popRoute('settings')} backLabel="‹ Profile" />

        <View style={{ alignItems: 'center', marginTop: 10, marginBottom: 6 }}>
          <Text style={[styles.brand, { color: c.text }]}>GymMane</Text>
          <Text style={[styles.version, { color: c.textSecondary }]}>{t('version', { v: VERSION })}</Text>
        </View>

        <Card style={{ marginTop: 10 }}>
          {HIGHLIGHTS.map(([key, why], i) => (
            <Row key={key} title={t(key)} why={why} last={i === HIGHLIGHTS.length - 1} />
          ))}
        </Card>

        <SectionLabel>WHAT'S INSIDE</SectionLabel>
        <Card>
          {INSIDE.map(([key, why], i) => (
            <Row
              key={key}
              title={key === 'exercisesInside' ? t(key, { n: kExercises.length }) : t(key)}
              why={why}
              last={i === INSIDE.length - 1}
            />
          ))}
        </Card>

        <SectionLabel>MADE WITH LOVE BY</SectionLabel>
        <Card>
          <LinkItem label="InlitX" sub="github.com/InlitX" onPress={() => open(AUTHOR_URL)} />
          <LinkItem label={sentenceCase(t('sourceCode'))} sub="InlitX/GymMane" onPress={() => open(REPO_URL)} last />
        </Card>

        <SectionLabel>LICENCE</SectionLabel>
        <Card style={{ paddingVertical: 16 }}>
          <Text style={[styles.licence, { color: c.textSecondary }]}>
            Based on GymMane by InlitX. This React Native edition is a derivative work released under the
            GNU General Public License v3.0 (GPL-3.0-only), the same licence as the original. Exercise art
            is licensed CC BY-SA 4.0.
          </Text>
        </Card>

        <Text style={[styles.blurb, { color: c.textTertiary }]}>{t('aboutBlurb')}</Text>
      </ScrollView>
    </View>
  );
}

function Row({ title, why, last }: { title: string; why: string; last?: boolean }): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={[styles.row, last ? null : { borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <Text style={[styles.rowTitle, { color: c.text }]}>{title}</Text>
      <Text style={[styles.rowWhy, { color: c.textSecondary }]}>{why}</Text>
    </View>
  );
}

function LinkItem({ label, sub, onPress, last }: { label: string; sub: string; onPress: () => void; last?: boolean }): React.JSX.Element {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} style={[styles.linkRow, last ? null : { borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: c.text }]}>{label}</Text>
        <Text style={[styles.linkSub, { color: c.textTertiary }]}>{sub}</Text>
      </View>
      <Ph name="arrowUpRight" size={15} color={c.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  brand: { fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  version: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  row: { paddingVertical: 14 },
  rowTitle: { fontSize: 15, fontWeight: '700' },
  rowWhy: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  linkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  linkSub: { fontSize: 12.5, marginTop: 2 },
  chevron: { fontSize: 18, marginLeft: 10 },
  licence: { fontSize: 13, lineHeight: 20 },
  blurb: { fontSize: 12.5, textAlign: 'center', marginTop: 24 },
});
