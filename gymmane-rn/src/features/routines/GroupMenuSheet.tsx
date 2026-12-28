import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { ConfirmSheet } from '../../components/kit';
import { Ph } from '../../icons/Ph';

/**
 * Port of _groupMenu in lib/screens/routines_screen.dart: rename a folder,
 * take the folder away and keep its routines, or delete the lot. Deleting
 * keeps your workout history, as Dart's wording promises.
 */
export function GroupMenuSheet({
  name,
  onClose,
}: {
  name: string;
  onClose: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(name);
  const [confirming, setConfirming] = useState(false);
  if (data == null) return null;

  const count = data.collections.routines.filter((r) => r.group === name).length;

  const option = (
    label: string,
    icon: 'pencilSimple' | 'folderSimpleMinus' | 'trash',
    onPress: () => void,
    danger = false,
  ): React.JSX.Element => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.option, { backgroundColor: c.bgRaised2 }]}
    >
      <Ph name={icon} size={16} color={danger ? c.danger : c.textSecondary} />
      <Text style={[styles.optionLabel, { color: danger ? c.danger : c.text }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 16 }} />
        <Text style={[styles.title, { color: c.text }]}>{name}</Text>
        <View style={{ height: 4 }} />
        <Text style={[styles.sub, { color: c.textSecondary }]}>{t('routineCount', { n: count })}</Text>
        <View style={{ height: 14 }} />

        {renaming ? (
          <>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t('groupNameHint')}
              placeholderTextColor={c.textTertiary}
              selectionColor={c.accent}
              style={[styles.input, { color: c.text, borderBottomColor: c.border }]}
            />
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('cancel')}
                onPress={() => setRenaming(false)}
                style={styles.action}
              >
                <Text style={[styles.cancel, { color: c.textSecondary }]}>{t('cancel')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('save')}
                onPress={() => {
                  if (draft.trim() !== name) store.getState().renameGroup(name, draft);
                  onClose();
                }}
                style={styles.action}
              >
                <Text style={[styles.save, { color: c.accent }]}>{t('save')}</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            {option(t('groupRename'), 'pencilSimple', () => setRenaming(true))}
            {option(t('groupUngroup'), 'folderSimpleMinus', () => {
              store.getState().renameGroup(name, '');
              onClose();
            })}
            {option(t('groupDeleteAll'), 'trash', () => setConfirming(true), true)}
          </>
        )}
      </View>

      <ConfirmSheet
        visible={confirming}
        title={t('groupDeleteTitle', { name })}
        body={t('groupDeleteBody', { count: t('routineCount', { n: count }) })}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          store.getState().deleteGroup(name);
          onClose();
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
  },
  optionLabel: { fontSize: 14.5, fontWeight: '600' },
  input: { fontSize: 17, fontWeight: '700', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
  action: { paddingHorizontal: 14, paddingVertical: 10 },
  cancel: { fontSize: 14, fontWeight: '600' },
  save: { fontSize: 14, fontWeight: '800' },
});
