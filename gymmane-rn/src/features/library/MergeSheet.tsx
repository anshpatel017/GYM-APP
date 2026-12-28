import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { mergeTargets } from '../../catalog/library';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { muscleLabel } from '../../catalog/labels';
import { exerciseSearch } from '../../services/exerciseMatch';
import { SearchField } from '../../components/kit';
import { Ph } from '../../icons/Ph';

/**
 * Port of _MergeTargetSheet in exercise_detail_screen.dart: pick the exercise
 * whose history this one should join. The list is Dart's mergeTargets — only
 * exercises logged the same way — forty deep until you search, then sixty.
 */
export function MergeSheet({
  fromId,
  visible,
  onPick,
  onCancel,
}: {
  fromId: string;
  visible: boolean;
  onPick: (toId: string) => void;
  onCancel: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    if (data == null) return [];
    const all = mergeTargets(data, fromId);
    const q = query.trim();
    if (q.length === 0) return all.slice(0, 40);
    return all.filter(exerciseSearch(q)).slice(0, 60);
  }, [data, fromId, query]);

  if (!visible || data == null) return null;
  const from = [...data.collections.custom, ...mergeTargets(data, fromId)].find((e) => e.id === fromId);
  const fromName = from == null ? '' : localizedExerciseName(from.id, locale, from.name);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <Pressable style={styles.scrim} onPress={onCancel} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>{t('mergeExerciseInto', { name: fromName })}</Text>
        <View style={{ marginTop: 14 }}>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={t('searchAllExercises')}
            color={c.bgRaised2}
          />
        </View>
        <ScrollView style={{ maxHeight: 420, marginTop: 12 }} keyboardShouldPersistTaps="handled">
          <View style={[styles.group, { backgroundColor: c.bgRaised2 }]}>
            {results.map((ex, i) => (
              <Pressable
                key={ex.id}
                accessibilityRole="button"
                accessibilityLabel={localizedExerciseName(ex.id, locale, ex.name)}
                onPress={() => onPick(ex.id)}
                style={[styles.row, i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border } : null]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowName, { color: c.text }]}>
                    {localizedExerciseName(ex.id, locale, ex.name)}
                  </Text>
                  <Text style={[styles.rowMeta, { color: c.textSecondary }]}>{muscleLabel(ex.primary, t)}</Text>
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
  // Same shape as the prefs sheets: the scrim flexes, the sheet sits under it.
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  group: { borderRadius: 18, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, gap: 10 },
  rowName: { fontSize: 14.5, fontWeight: '600' },
  rowMeta: { fontSize: 11.5, fontWeight: '500', marginTop: 2 },
});
