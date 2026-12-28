import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { longDate } from '../../utils/dates';
import { fitFileName, workoutFit } from '../../services/fitExport';
import { downloadBytes } from '../../platform/backupFiles';
import { Ph } from '../../icons/Ph';

/**
 * Export a workout for Strava, ported from lib/screens/strava_sheet.dart.
 * Strava reads Garmin .fit directly, so each row writes one session out as a
 * .fit file. Flutter hands it to the OS share sheet; the RN build downloads it
 * (web) and tells you where to upload it.
 */
export function StravaSheet({ onClose }: { onClose: () => void }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [done, setDone] = useState<string | null>(null);

  const sessions = useMemo(
    () => [...(data?.collections.sessions ?? [])].sort((a, b) => b.date.getTime() - a.date.getTime()),
    [data],
  );
  if (data == null) return null;

  const isLb = data.settings.units === 'lb';

  const exportOne = (i: number): void => {
    const s = sessions[i];
    if (s == null) return;
    const bytes = workoutFit(s, { pounds: isLb });
    const name = fitFileName(s.date);
    void downloadBytes(name, bytes, 'application/octet-stream').then((ok) => {
      setDone(ok ? name : null);
    });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />

        <View style={styles.head}>
          <Text style={[styles.title, { color: c.text }]}>Strava</Text>
          <View style={[styles.beta, { backgroundColor: c.accentSoft }]}>
            <Text style={[styles.betaText, { color: c.accent }]}>{t('stravaBeta')}</Text>
          </View>
        </View>
        <Text style={[styles.intro, { color: c.textSecondary }]}>{t('stravaIntro')}</Text>

        {sessions.length === 0 ? (
          <Text style={[styles.empty, { color: c.textTertiary }]}>{t('stravaEmpty')}</Text>
        ) : (
          <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ paddingTop: 14, gap: 8 }}>
            {sessions.map((s, i) => {
              const minutes = Math.trunc(s.durationSec / 60);
              return (
                <Pressable
                  key={`${s.date.getTime()}-${i}`}
                  accessibilityRole="button"
                  accessibilityLabel={longDate(s.date, locale)}
                  onPress={() => exportOne(i)}
                  style={[styles.row, { backgroundColor: c.bgRaised2 }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={[styles.rowDate, { color: c.text }]}>
                      {longDate(s.date, locale)}
                    </Text>
                    <Text style={[styles.rowMeta, { color: c.textSecondary }]}>
                      {t('setCount', { n: s.setCount })}
                      {minutes > 0 ? ` · ${minutes} min` : ''}
                    </Text>
                  </View>
                  <View style={[styles.rowIcon, { backgroundColor: c.accentSoft }]}>
                    <Ph name="export" size={17} color={c.accent} />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {done != null ? (
          <>
            <Text style={[styles.saved, { color: c.sage }]}>{done}</Text>
            <Text style={[styles.uploadHint, { color: c.textTertiary }]}>{t('exportForStravaHint')}</Text>
          </>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 21, fontWeight: '700' },
  beta: { borderRadius: 100, paddingHorizontal: 9, paddingVertical: 3 },
  betaText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2 },
  intro: { fontSize: 13, fontWeight: '500', lineHeight: 19, marginTop: 10 },
  empty: { fontSize: 13.5, fontWeight: '600', textAlign: 'center', paddingVertical: 28 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, paddingLeft: 16, paddingRight: 12, paddingVertical: 12 },
  rowDate: { fontSize: 14.5, fontWeight: '700' },
  rowMeta: { fontSize: 12, fontWeight: '500', marginTop: 3 },
  rowIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  saved: { fontSize: 13, fontWeight: '700', marginTop: 14, textAlign: 'center' },
  uploadHint: { fontSize: 11.5, lineHeight: 16, marginTop: 6, textAlign: 'center' },
});
