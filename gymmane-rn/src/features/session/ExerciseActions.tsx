import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { muscleLabel } from '../../catalog/labels';
import { swapOptions } from '../../state/sessionLogic';
import { trainSearchResults } from '../../catalog/library';
import { SearchField } from '../../components/kit';
import { Ph } from '../../icons/Ph';

/**
 * Swapping or adding an exercise mid-workout, from Dart's two session sheets.
 * Swap offers swapOptions' ranked alternatives; add searches the catalog.
 */
export function ExerciseActions({
  mode,
  exIdx,
  exId,
  onClose,
}: {
  mode: 'swap' | 'add';
  exIdx: number;
  exId: string;
  onClose: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const list = useMemo(() => {
    if (data == null) return [];
    if (mode === 'swap') return swapOptions(data, exId);
    const inSession = new Set(data.collections.live?.exercises.map((e) => e.id) ?? []);
    return trainSearchResults(data, query, locale).filter((e) => !inSession.has(e.id));
  }, [data, mode, exId, query, locale]);

  if (data == null) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>
          {mode === 'swap' ? t('swapExercise') : t('addExercises')}
        </Text>
        {mode === 'add' ? (
          <View style={{ marginTop: 14 }}>
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder={t('searchAllExercises')}
              color={c.bgRaised2}
            />
          </View>
        ) : null}
        <ScrollView style={{ maxHeight: 400, marginTop: 12 }} keyboardShouldPersistTaps="handled">
          <View style={[styles.group, { backgroundColor: c.bgRaised2 }]}>
            {list.map((ex, i) => (
              <Pressable
                key={ex.id}
                accessibilityRole="button"
                accessibilityLabel={localizedExerciseName(ex.id, locale, ex.name)}
                onPress={() => {
                  onClose();
                  if (mode === 'swap') store.getState().swapSessionExercise(exIdx, ex.id);
                  else store.getState().addExerciseToSession(ex.id);
                }}
                style={[styles.row, i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border } : null]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: c.text }]}>
                    {localizedExerciseName(ex.id, locale, ex.name)}
                  </Text>
                  <Text style={[styles.meta, { color: c.textSecondary }]}>{muscleLabel(ex.primary, t)}</Text>
                </View>
                <Ph name="caretRight" size={15} color={c.textTertiary} />
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  group: { borderRadius: 18, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, gap: 10 },
  name: { fontSize: 14.5, fontWeight: '600' },
  meta: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
});
