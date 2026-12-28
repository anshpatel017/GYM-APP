import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { parsePlan, previewPlan } from '../../services/planShare';
import { weekdayShort } from '../../utils/dates';
import { readClipboardText, pickTextFile } from '../../platform/clipboard';
import { Ph, type PhName } from '../../icons/Ph';

/**
 * Import routines from pasted text, ported from lib/screens/plan_import_sheet.dart:
 * paste or pick a file, see what GymMane found, then import.
 */
export function PlanImportSheet({
  initial = '',
  onClose,
  onImported,
}: {
  initial?: string;
  onClose: () => void;
  onImported?: (routines: number, added: number) => void;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [text, setText] = useState(initial);

  const plans = useMemo(() => (text.trim() === '' ? [] : parsePlan(text)), [text]);
  const preview = useMemo(() => (plans.length === 0 ? null : previewPlan(plans)), [plans]);

  const paste = (): void => {
    void readClipboardText().then((v) => {
      if (v != null && v.trim() !== '') setText(v);
    });
  };
  const choose = (): void => {
    void pickTextFile().then((v) => {
      if (v != null && v.trim() !== '') setText(v);
    });
  };

  const doImport = (): void => {
    const r = store.getState().importPlan(text);
    onClose();
    onImported?.(r.routines, r.added);
  };

  const days = (list: number[]): string => list.map((d) => weekdayShort(d, locale)).join(', ');

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>{t('importRoutines')}</Text>
        <Text style={[styles.hint, { color: c.textSecondary }]}>{t('importPasteHint')}</Text>

        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          placeholder={t('aiPasteHint')}
          placeholderTextColor={c.textTertiary}
          selectionColor={c.accent}
          style={[styles.input, { color: c.text, backgroundColor: c.bgRaised2 }]}
        />

        <View style={styles.actions}>
          <Action c={c} icon="clipboardText" label={t('pasteAction')} onPress={paste} />
          <Action c={c} icon="fileArrowUp" label={t('chooseFile')} onPress={choose} />
        </View>

        {preview != null ? (
          <ScrollView style={{ maxHeight: 170 }} contentContainerStyle={{ paddingTop: 14 }}>
            <Text style={[styles.summary, { color: c.textTertiary }]}>
              {`${t('routineCount', { n: preview.routines })} · ${t('exerciseCount', { n: preview.added })}`.toUpperCase()}
            </Text>
            {plans.map((p, i) => (
              <View key={`${p.name}-${i}`} style={[styles.row, { borderBottomColor: c.border }]}>
                <Text numberOfLines={1} style={[styles.rowName, { color: c.text }]}>
                  {p.name}
                </Text>
                <Text style={[styles.rowDays, { color: c.textTertiary }]}>
                  {p.days.length > 0 ? days(p.days) : `${p.items.length}`}
                </Text>
              </View>
            ))}
            {preview.missed.length > 0 ? (
              <Text style={[styles.missed, { color: c.warn }]}>
                {t('aiMissing', { n: preview.missed.length })}
              </Text>
            ) : null}
          </ScrollView>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('import')}
          disabled={preview == null || preview.routines === 0}
          onPress={doImport}
          style={[
            styles.import,
            { backgroundColor: preview == null || preview.routines === 0 ? c.mutedFill : c.accent },
          ]}
        >
          <Text
            style={[
              styles.importText,
              { color: preview == null || preview.routines === 0 ? c.textTertiary : c.bg },
            ]}
          >
            {t('import')}
          </Text>
        </Pressable>
      </View>
    </Modal>
  );
}

function Action({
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
      style={[styles.action, { borderColor: c.border }]}
    >
      <Ph name={icon} size={15} color={c.textSecondary} />
      <Text style={[styles.actionText, { color: c.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  title: { fontSize: 19, fontWeight: '800' },
  hint: { fontSize: 12.5, fontWeight: '500', lineHeight: 17.5, marginTop: 6 },
  input: { minHeight: 96, borderRadius: 14, padding: 14, fontSize: 12.5, marginTop: 14, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 42,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionText: { fontSize: 12.5, fontWeight: '700' },
  summary: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  rowName: { fontSize: 14, fontWeight: '600', flex: 1 },
  rowDays: { fontSize: 11.5, fontWeight: '600' },
  missed: { fontSize: 12, fontWeight: '600', marginTop: 10 },
  import: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  importText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
});
