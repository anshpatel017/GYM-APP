import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { AskTextSheet } from '../../components/kit';
import { routineGroups } from '../../state/routineLogic';
import { Ph } from '../../icons/Ph';

/**
 * Dart `_pickGroup` / `_newGroup` in lib/screens/routine_edit_screen.dart:
 * which folder this routine sits in.
 *
 * It was missing, and with it the only way to put a routine in a folder:
 * `setRoutineGroup` sat in the store with no caller, so the folder headers on
 * the Routines screen could only ever come from a template or an import.
 */
export function GroupPickSheet({
  routineId,
  onClose,
}: {
  routineId: string;
  onClose: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const [naming, setNaming] = useState(false);
  if (data == null) return null;

  const routine = data.collections.routines.find((r) => r.id === routineId);
  if (routine == null) return null;
  const groups = routineGroups(data);

  const pick = (group: string): void => {
    store.getState().setRoutineGroup(routineId, group);
    onClose();
  };

  const option = (label: string, on: boolean, onPress: () => void, key: string): React.JSX.Element => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.option, { backgroundColor: c.bgRaised2, borderColor: on ? c.ember : 'transparent' }]}
    >
      <Text numberOfLines={1} style={[styles.optionLabel, { color: c.text, flex: 1 }]}>
        {label}
      </Text>
      {on ? <Ph name="check" weight="bold" size={15} color={c.ember} /> : null}
    </Pressable>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 16 }} />
        <Text style={[styles.title, { color: c.text }]}>{t('routineGroup')}</Text>
        <View style={{ height: 14 }} />

        <ScrollView style={{ maxHeight: 360 }}>
          {option(t('noGroup'), routine.group === '', () => pick(''), 'none')}
          {groups.map((g) => option(g, routine.group === g, () => pick(g), g))}
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('newGroup')}
          onPress={() => setNaming(true)}
          style={[styles.ghost, { borderColor: c.border }]}
        >
          <Ph name="plus" size={16} color={c.text} />
          <Text style={[styles.ghostText, { color: c.text }]}>{t('newGroup')}</Text>
        </Pressable>
      </View>

      <AskTextSheet
        visible={naming}
        title={t('newGroup')}
        hint={t('groupNameHint')}
        onCancel={() => setNaming(false)}
        onSubmit={(name) => {
          setNaming(false);
          pick(name);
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
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1.4,
  },
  optionLabel: { fontSize: 14.5, fontWeight: '600' },
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 50,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
  },
  ghostText: { fontSize: 14, fontWeight: '700' },
});
