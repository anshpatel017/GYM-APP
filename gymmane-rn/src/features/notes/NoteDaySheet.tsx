import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { fullDate } from '../../utils/dates';
import { NOTE_KIND_KEYS, noteDayLabel, noteKindColor } from './NotesScreen';
import { Ph, type PhName } from '../../icons/Ph';

/** Dart noteKindIcon, in kind order. */
const KIND_ICON: PhName[] = ['notePencil', 'crosshair', 'checkCircle', 'warning'];

/**
 * Port of showNoteDaySheet in lib/widgets/note_kit.dart: hold a day in the
 * calendar and pick which kind of note to start on it.
 */
export function NoteDaySheet({
  day,
  scope,
  onClose,
}: {
  day: Date;
  scope: string;
  onClose: () => void;
}): React.JSX.Element {
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 26 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>{noteDayLabel(day, t, locale)}</Text>
        <Text style={[styles.sub, { color: c.textSecondary }]}>{fullDate(day, locale)}</Text>
        <View style={[styles.group, { backgroundColor: c.bgRaised2 }]}>
          {NOTE_KIND_KEYS.map((key, k) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={t(key)}
              onPress={() => {
                onClose();
                store.getState().openNoteEditor({ exerciseId: scope, date: day, kind: k });
              }}
              style={[styles.row, k > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border } : null]}
            >
              <Ph name={KIND_ICON[k] ?? 'notePencil'} size={19} color={noteKindColor(c, k)} />
              <Text style={[styles.rowText, { color: c.text }]}>{t(key)}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center', marginTop: 3 },
  group: { borderRadius: 18, overflow: 'hidden', marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16, paddingVertical: 14 },
  rowText: { fontSize: 14.5, fontWeight: '600' },
});
