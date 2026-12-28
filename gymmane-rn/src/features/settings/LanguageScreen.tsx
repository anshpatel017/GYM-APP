import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { ScreenHeader } from '../../components/kit';
import { LOCALE_CODES, LOCALE_NAMES } from '../../i18n/i18n';
import { useT } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';

/** Language picker — 17 locales extracted from the Flutter ARB files. */
export function LanguageScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  if (data == null) return null;
  const current = data.settings.language;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <ScreenHeader title={t('languageLabel')} onBack={() => store.getState().popRoute('preferences')} backLabel="‹ Back" />
        <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
          {LOCALE_CODES.map((code, i) => {
            const on = code === current;
            return (
              <Pressable
                key={code}
                onPress={() => {
                  store.getState().setLanguage(code);
                  store.getState().popRoute('preferences');
                }}
                style={[styles.row, i === LOCALE_CODES.length - 1 ? null : { borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth }]}
              >
                <Text style={[styles.name, { color: on ? c.accent : c.text }]}>{LOCALE_NAMES[code] ?? code}</Text>
                {on ? <Ph name="check" weight="bold" size={15} color={c.accent} /> : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 15 },
  name: { fontSize: 16, fontWeight: '600' },
  check: { fontSize: 16, fontWeight: '800' },
});
