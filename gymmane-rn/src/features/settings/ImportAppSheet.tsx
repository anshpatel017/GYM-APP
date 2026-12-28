import React, { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';
import { pickFileBytes } from '../../platform/backupFiles';
import { looksLikeSqlite } from '../../services/sqlite';
import { parseFitNotes } from '../../services/fitNotes';
import {
  ImportFormat,
  detectFormat,
  needsUnitChoice,
  parseImport,
  weightCsvFromZip,
  type ImportResult,
} from '../../services/importFormats';
import { unzip, utf8Decode } from '../../services/zip';

/** Dart's own list in _openImportApps, in its order. */
const APPS: Array<[string, string]> = [
  ['Hevy', 'workout_data.csv'],
  ['Strong', 'strong.csv'],
  ['Lyfta', 'LyftaExport.csv'],
  ['FitNotes', '.fitnotes'],
  ['openGym', 'opengym-backup.json'],
  ['CSV', ''],
];

/**
 * Port of _openImportApps and _importFromApp in settings_screen.dart: the
 * sheet listing the exports GymMane reads, then the pick-and-parse itself.
 * The parsers were already here; nothing in the app reached them.
 */
export function ImportAppSheet({
  onClose,
  onResult,
}: {
  onClose: () => void;
  onResult: (message: string) => void;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const [askUnit, setAskUnit] = useState<string | null>(null);

  const summary = (sessions: number, weights: number): string => {
    if (sessions > 0 && weights > 0) {
      return `${t('importDone', { n: sessions })} · ${t('importWeights', { n: weights })}`;
    }
    if (sessions > 0) return t('importDone', { n: sessions });
    if (weights > 0) return t('importWeights', { n: weights });
    return t('importNothing');
  };

  const apply = (parsed: ImportResult): void => {
    const sessions = store.getState().importParsedSessions(parsed.sessions);
    const weights = store.getState().importParsedWeights(parsed.weights);
    onResult(summary(sessions, weights));
    onClose();
  };

  const choose = (): void => {
    void pickFileBytes('').then((bytes) => {
      if (bytes == null) return;
      if (bytes.length === 0) {
        onResult(t('importReadFailed'));
        return;
      }

      // Dart checks the SQLite magic first: a FitNotes backup is a database,
      // not text, so decoding it would only produce rubbish.
      if (looksLikeSqlite(bytes)) {
        const parsed = parseFitNotes(bytes);
        if (parsed == null) {
          onResult(t('importUnknownFormat'));
          return;
        }
        apply(parsed);
        return;
      }

      let raw: string | null = null;
      try {
        if (bytes.length > 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
          raw = weightCsvFromZip(
            [...unzip(bytes)].map(([name, data]) => ({ name, text: utf8Decode(data) })),
          );
          if (raw == null) {
            onResult(t('importZipNoWeights'));
            return;
          }
        } else {
          raw = new TextDecoder('utf-8').decode(bytes);
        }
      } catch {
        raw = null;
      }
      if (raw == null) {
        onResult(t('importReadFailed'));
        return;
      }
      if (detectFormat(raw) === ImportFormat.unknown) {
        onResult(t('importUnknownFormat'));
        return;
      }
      // Dart asks which unit when the export does not say.
      if (needsUnitChoice(raw)) {
        setAskUnit(raw);
        return;
      }
      apply(parseImport(raw, store.getState().data?.settings.units === 'lb'));
    });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 16 }} />
        <Text style={[styles.title, { color: c.text }]}>{t('importFromApp')}</Text>
        <View style={{ height: 16 }} />
        <Text style={[styles.kicker, { color: c.textTertiary }]}>{t('importApps')}</Text>
        <View style={{ height: 10 }} />
        <ScrollView style={{ maxHeight: 280 }}>
          <View style={[styles.appList, { backgroundColor: c.bgRaised2 }]}>
            {APPS.map(([name, what], i) => (
              <View key={name}>
                {i > 0 ? <View style={[styles.divider, { backgroundColor: c.border }]} /> : null}
                <View style={styles.appRow}>
                  <Text style={[styles.appName, { color: c.text, flex: 1 }]}>{name}</Text>
                  <Text numberOfLines={1} style={[styles.appWhat, { color: c.textTertiary, flexShrink: 1 }]}>
                    {what === '' ? t('importOtherCsv') : what}
                  </Text>
                </View>
              </View>
            ))}
          </View>
          <View style={{ height: 12 }} />
          <Text style={[styles.hint, { color: c.textTertiary }]}>{t('importHint')}</Text>
        </ScrollView>
        <View style={{ height: 18 }} />

        {askUnit == null ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chooseFile')}
              onPress={choose}
              style={[styles.primary, { backgroundColor: c.ember }]}
            >
              <Text style={[styles.primaryText, { color: c.onEmber }]}>{t('chooseFile')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('importAskApp')}
              onPress={() => {
                onClose();
                void openLink(FEATURE_URL, onResult, t('cantOpenLink'));
              }}
              style={styles.askRow}
            >
              <Ph name="githubLogo" size={15} color={c.accent} />
              <View style={{ width: 8 }} />
              <Text style={[styles.askText, { color: c.accent }]}>{t('importAskApp')}</Text>
            </Pressable>
          </>
        ) : (
          /* Dart _askImportUnit: two buttons, kg or lb. */
          <View>
            <Text style={[styles.unitTitle, { color: c.text }]}>{t('importUnitTitle')}</Text>
            <View style={{ height: 6 }} />
            <Text style={[styles.unitBody, { color: c.textSecondary }]}>{t('importUnitBody')}</Text>
            <View style={{ height: 14 }} />
            <View style={{ flexDirection: 'row' }}>
              {(['kg', 'lb'] as const).map((u) => (
                <Pressable
                  key={u}
                  accessibilityRole="button"
                  accessibilityLabel={u}
                  onPress={() => {
                    const raw = askUnit;
                    setAskUnit(null);
                    apply(parseImport(raw, u === 'lb'));
                  }}
                  style={[styles.unitBtn, { backgroundColor: c.bgRaised2 }]}
                >
                  <Text style={[styles.unitBtnText, { color: c.accent }]}>{u}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

/** Dart _kFeatureUrl. */
const FEATURE_URL = 'https://github.com/InlitX/GymMane/issues/new?labels=enhancement';

/** Dart _open: hand the link to the OS, and say so when nothing takes it. */
export async function openLink(
  url: string,
  onFail: (message: string) => void,
  failMessage: string,
): Promise<void> {
  try {
    const ok = await Linking.canOpenURL(url);
    if (!ok) {
      onFail(failMessage);
      return;
    }
    await Linking.openURL(url);
  } catch {
    onFail(failMessage);
  }
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { fontSize: 19, fontWeight: '700', textAlign: 'center' },
  kicker: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  appList: { borderRadius: 18, overflow: 'hidden' },
  appRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, gap: 10 },
  appName: { fontSize: 14, fontWeight: '700' },
  appWhat: { fontSize: 11.5, fontWeight: '500' },
  divider: { height: 1, marginHorizontal: 16 },
  hint: { fontSize: 11.5, fontWeight: '500', lineHeight: 16 },
  primary: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 15, fontWeight: '800' },
  askRow: { height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  askText: { fontSize: 13, fontWeight: '600' },
  unitTitle: { fontSize: 18, fontWeight: '700' },
  unitBody: { fontSize: 13, fontWeight: '500' },
  unitBtn: { flex: 1, height: 46, marginHorizontal: 4, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  unitBtnText: { fontSize: 15, fontWeight: '800' },
});
