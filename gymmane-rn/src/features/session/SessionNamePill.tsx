import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { store } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';
import type { LoggedSession } from '../../models/workout';

/**
 * Port of _namePill in lib/screens/session_screen.dart: a workout can be
 * given a name of its own. `LoggedSession.name` round-tripped in the blob
 * but nothing in RN could set it.
 */
export function SessionNamePill({ session }: { session: LoggedSession }): React.JSX.Element {
  const c = useTheme();
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const name = session.name;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('sessionName')}
        onPress={() => {
          setDraft(name ?? '');
          setEditing(true);
        }}
        style={[styles.pill, { backgroundColor: name == null ? c.bgRaised2 : c.accentSoft }]}
      >
        <Ph name="pencilSimple" size={13} color={name == null ? c.textSecondary : c.accent} />
        <Text
          numberOfLines={1}
          style={[styles.text, { color: name == null ? c.textSecondary : c.accent }]}
        >
          {name ?? t('nameWorkout')}
        </Text>
      </Pressable>

      <Modal visible={editing} transparent animationType="fade" onRequestClose={() => setEditing(false)}>
        <Pressable style={styles.scrim} onPress={() => setEditing(false)} />
        <View style={styles.centre} pointerEvents="box-none">
          <View style={[styles.prompt, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
            <Text style={[styles.title, { color: c.text }]}>{t('sessionName')}</Text>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t('sessionNameHint')}
              placeholderTextColor={c.textTertiary}
              selectionColor={c.accent}
              style={[styles.input, { color: c.text, borderBottomColor: c.border }]}
            />
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('cancel')}
                onPress={() => setEditing(false)}
                style={styles.action}
              >
                <Text style={[styles.cancel, { color: c.textSecondary }]}>{t('cancel')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('save')}
                onPress={() => {
                  setEditing(false);
                  store.getState().renameSession(session, draft);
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
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    maxWidth: 230,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 100,
  },
  text: { fontSize: 12.5, fontWeight: '700', flexShrink: 1 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  centre: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 28 },
  prompt: { width: '100%', borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 20 },
  title: { fontSize: 15, fontWeight: '800', letterSpacing: 0.6 },
  input: { fontSize: 17, fontWeight: '700', paddingVertical: 10, marginTop: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
  action: { paddingHorizontal: 14, paddingVertical: 10 },
  cancel: { fontSize: 14, fontWeight: '600' },
  save: { fontSize: 14, fontWeight: '800' },
});
