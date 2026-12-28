import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { sentenceCase } from '../../utils/format';
import { showToast } from '../../components/Toast';
import { Ph } from '../../icons/Ph';

/**
 * Port of _saveRoutine in lib/screens/session_screen.dart: on the finish
 * screen, offer to keep the workout as a routine — or, when it came from
 * one and you changed it, to save those changes back into it. Dart shows
 * this only when there is something to save.
 */
export function SaveRoutineAction(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const finished = useStore((s) => s.finishedSession);
  useStore((s) => s.sessionRev);
  const c = useTheme();
  const t = useT();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  if (data == null || finished == null) return null;

  const routine = data.collections.routines.find((r) => r.id === finished.routineId) ?? null;
  const edited = store.getState().sessionEditedRoutine();
  // Dart: offer it for a loose workout, or a routine you have changed.
  if (routine != null && !edited) return null;

  const label = routine == null ? t('saveAsRoutine') : t('saveToRoutine');

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          if (routine != null) {
            store.getState().saveSessionIntoRoutine();
            showToast({
              title: t('routineUpdated'),
              icon: 'listChecks',
              iconWeight: 'fill',
              accent: 'sage',
            });
            return;
          }
          setName(store.getState().finishedEntry?.name ?? '');
          setNaming(true);
        }}
        style={[styles.ghost, { borderColor: c.border }]}
      >
        <Ph name="listChecks" size={15} color={c.text} />
        <Text style={[styles.ghostText, { color: c.text }]}>{label}</Text>
      </Pressable>

      {/* Dart askText(routineName). */}
      <Modal visible={naming} transparent animationType="fade" onRequestClose={() => setNaming(false)}>
        <Pressable style={styles.scrim} onPress={() => setNaming(false)} />
        <View style={styles.centre} pointerEvents="box-none">
          <View style={[styles.prompt, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
            <Text style={[styles.promptTitle, { color: c.text }]}>{t('routineName')}</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={sentenceCase(t('newRoutineName'))}
              placeholderTextColor={c.textTertiary}
              selectionColor={c.accent}
              style={[styles.input, { color: c.text, borderBottomColor: c.border }]}
            />
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('cancel')}
                onPress={() => setNaming(false)}
                style={styles.action}
              >
                <Text style={[styles.cancel, { color: c.textSecondary }]}>{t('cancel')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('save')}
                onPress={() => {
                  const clean = name.trim() || sentenceCase(t('newRoutineName'));
                  setNaming(false);
                  setName('');
                  if (store.getState().saveSessionAsRoutine(clean).length > 0) {
                    showToast({
                      title: t('savedAsRoutine'),
                      subtitle: clean,
                      icon: 'listChecks',
                      iconWeight: 'fill',
                      accent: 'sage',
                    });
                  }
                }}
                style={styles.action}
              >
                <Text style={[styles.save, { color: c.accent }]}>{t('save')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 46,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 10,
  },
  ghostText: { fontSize: 14, fontWeight: '700' },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  centre: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 28 },
  prompt: { width: '100%', borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 20 },
  promptTitle: { fontSize: 15, fontWeight: '800', letterSpacing: 0.6 },
  input: { fontSize: 17, fontWeight: '700', paddingVertical: 10, marginTop: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
  action: { paddingHorizontal: 14, paddingVertical: 10 },
  cancel: { fontSize: 14, fontWeight: '600' },
  save: { fontSize: 14, fontWeight: '800' },
});
