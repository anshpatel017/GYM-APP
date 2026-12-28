import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { sentenceCase } from '../../utils/format';
import { useTheme } from '../../theme/ThemeProvider';
import { PrimaryButton, Segmented } from '../../components/kit';
import { kExerciseById } from '../../catalog/exercises';
import { filteredExercises } from '../../catalog/library';
import { NOTE_KIND_KEYS } from './NotesScreen';
import { useT, useLocale } from '../../i18n/useT';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { Ph } from '../../icons/Ph';
import { Ic, SvgPathIcon } from '../../icons/Ic';

/** Note editor, ported from lib/screens/note_edit_screen.dart. */
export function NoteEditScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const noteId = useStore((s) => s.activeNoteId);
  const draftExercise = useStore((s) => s.noteDraftExerciseId);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();

  const existing = useMemo(
    () => (noteId != null ? (data?.collections.notes.find((n) => n.id === noteId) ?? null) : null),
    [data, noteId],
  );
  const [text, setText] = useState<string | null>(null);
  const [kind, setKind] = useState<number | null>(null);
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');

  if (data == null) return null;
  const value = text ?? existing?.text ?? '';
  // Dart noteDraftKind: the day sheet can start a note already typed.
  const curKind = kind ?? existing?.kind ?? store.getState().noteDraftKind;
  const curExercise = exerciseId ?? existing?.exerciseId ?? draftExercise ?? '';
  const exName = curExercise ? localizedExerciseName(curExercise, locale, kExerciseById.get(curExercise)?.name ?? '') : '';

  // Dart _canSave: an empty note is not saved, and the button says so.
  const canSave = value.trim().length > 0;
  const save = (): void => {
    if (!canSave) return;
    store.getState().saveNote({ id: noteId, exerciseId: curExercise, kind: curKind, text: value });
    store.getState().closeNoteEditor();
  };
  const del = (): void => {
    if (noteId != null) store.getState().deleteNote(noteId);
    store.getState().closeNoteEditor();
  };

  if (picking) {
    const list = filteredExercises(data, { query });
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 12 }}>
        <View style={styles.pickHeader}>
          <Text style={[styles.pickTitle, { color: c.text }]}>ATTACH EXERCISE</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('done')} onPress={() => setPicking(false)} hitSlop={10}>
            <Text style={[styles.action, { color: c.accent }]}>{sentenceCase(t('done'))}</Text>
          </Pressable>
        </View>
        <View style={{ paddingHorizontal: 20, marginTop: 10 }}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('searchExercises')}
            placeholderTextColor={c.textTertiary}
            style={[styles.search, { backgroundColor: c.bgRaised, borderColor: c.border, color: c.text }]}
          />
          <Pressable
            onPress={() => {
              setExerciseId('');
              setPicking(false);
            }}
            style={[styles.clearRow, { borderBottomColor: c.border }]}
          >
            <Text style={[styles.clearText, { color: c.textSecondary }]}>No exercise (general note)</Text>
          </Pressable>
        </View>
        <FlatList
          data={list}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                setExerciseId(item.id);
                setPicking(false);
              }}
              style={[styles.pickRow, { borderBottomColor: c.border }]}
            >
              <Text style={[styles.pickName, { color: c.text }]}>{localizedExerciseName(item.id, locale, item.name)}</Text>
            </Pressable>
          )}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={() => store.getState().closeNoteEditor()} hitSlop={10}>
            <SvgPathIcon paths={Ic.chevronLeft} size={16} color={c.text} />
          </Pressable>
          {noteId != null ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('delete')} onPress={del} hitSlop={10}>
              <Text style={[styles.action, { color: c.danger }]}>{t('delete')}</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={[styles.title, { color: c.text }]}>{noteId != null ? t('editNote') : t('newNote')}</Text>

        <Text style={[styles.label, { color: c.textTertiary }]}>{t('noteKindLabel')}</Text>
        <Segmented
          options={NOTE_KIND_KEYS.map((k, i) => ({ key: String(i), label: t(k) }))}
          value={String(curKind)}
          onChange={(k) => setKind(Number(k))}
        />

        <Text style={[styles.label, { color: c.textTertiary, marginTop: 20 }]}>{t('noteTextLabel')}</Text>
        <TextInput
          value={value}
          onChangeText={setText}
          placeholder={t('notePlaceholder')}
          placeholderTextColor={c.textTertiary}
          multiline
          style={[styles.textArea, { backgroundColor: c.bgRaised, borderColor: c.border, color: c.text }]}
        />

        <Text style={[styles.label, { color: c.textTertiary, marginTop: 20 }]}>{t('noteExerciseLabel')}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('noteExerciseLabel')}
          onPress={() => setPicking(true)}
          style={[styles.exBtn, { backgroundColor: c.bgRaised, borderColor: c.border }]}
        >
          <Text style={[styles.exBtnText, { color: exName ? c.text : c.textTertiary }]}>{exName || t('noteGeneral')}</Text>
          <Ph name="caretRight" size={15} color={c.textTertiary} />
        </Pressable>

        <PrimaryButton
          label={t('save')}
          bg={canSave ? c.ember : c.mutedFill}
          fg={canSave ? c.onEmber : c.textTertiary}
          onPress={save}
          style={{ marginTop: 28 }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  action: { fontSize: 15, fontWeight: '700' },
  title: { fontSize: 24, fontWeight: '800', marginTop: 8, marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 8, marginTop: 8 },
  textArea: { minHeight: 120, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14, fontSize: 15, lineHeight: 21, textAlignVertical: 'top' },
  exBtn: { flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16 },
  exBtnText: { fontSize: 15, fontWeight: '600', flex: 1 },
  chevron: { fontSize: 20 },

  pickHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  pickTitle: { fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  search: { height: 44, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, fontSize: 15 },
  clearRow: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, marginTop: 4 },
  clearText: { fontSize: 14, fontWeight: '600' },
  pickRow: { paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  pickName: { fontSize: 15, fontWeight: '600' },
});
