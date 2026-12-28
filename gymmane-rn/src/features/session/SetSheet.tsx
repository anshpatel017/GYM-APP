import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { SetKind } from '../../models/workout';
import { setKindColor } from '../../theme/setKind';
import { showToast } from '../../components/Toast';
import { Ph } from '../../icons/Ph';

const KINDS: SetKind[] = [SetKind.normal, SetKind.warmup, SetKind.drop, SetKind.failure, SetKind.restPause];

const LABEL: Record<SetKind, string> = {
  [SetKind.normal]: 'setTypeNormal',
  [SetKind.warmup]: 'setTypeWarmup',
  [SetKind.drop]: 'setTypeDrop',
  [SetKind.failure]: 'setTypeFailure',
  [SetKind.restPause]: 'setTypeRestPause',
};
const INFO: Record<SetKind, string> = {
  [SetKind.normal]: 'setTypeNormalInfo',
  [SetKind.warmup]: 'setTypeWarmupInfo',
  [SetKind.drop]: 'setTypeDropInfo',
  [SetKind.failure]: 'setTypeFailureInfo',
  [SetKind.restPause]: 'setTypeRestPauseInfo',
};

/**
 * Port of askSetKind / SetKindOptions in lib/widgets/set_kind.dart plus the
 * set sheet in session_screen.dart: every set kind with what it means, and
 * Delete set at the foot. RN used to cycle the kind on tap with no
 * explanation and had no way to remove a set at all.
 */
export function SetSheet({
  exIdx,
  setIdx,
  current,
  onClose,
}: {
  exIdx: number;
  setIdx: number;
  current: SetKind;
  onClose: () => void;
}): React.JSX.Element {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.textSecondary }]}>{t('setType')}</Text>
        <ScrollView style={{ maxHeight: 400 }}>
          {KINDS.map((kind) => {
            const on = kind === current;
            const tint = setKindColor(c, kind);
            return (
              <Pressable
                key={kind}
                accessibilityRole="button"
                accessibilityLabel={t(LABEL[kind])}
                accessibilityState={{ selected: on }}
                onPress={() => store.getState().setSetKind(exIdx, setIdx, kind)}
                style={[
                  styles.option,
                  { backgroundColor: on ? c.bgRaised2 : 'transparent', borderColor: on ? tint : c.border },
                ]}
              >
                <View style={[styles.dot, { backgroundColor: tint }]} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, { color: c.text }]}>{t(LABEL[kind])}</Text>
                  <Text style={[styles.info, { color: c.textSecondary }]}>{t(INFO[kind])}</Text>
                </View>
                {on ? <Ph name="check" weight="bold" size={14} color={tint} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('done')}
          onPress={onClose}
          style={[styles.done, { backgroundColor: c.accent }]}
        >
          <Text style={[styles.doneText, { color: c.bg }]}>{t('done')}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('deleteSet')}
          onPress={() => {
            onClose();
            // Dart _deleteSet: the toast puts it back with insertSet.
            const gone = store.getState().removeSet(exIdx, setIdx);
            if (gone == null) return;
            showToast({
              title: t('setDeleted'),
              icon: 'trash',
              iconWeight: 'fill',
              accent: 'danger',
              action: t('undo'),
              onPress: () => store.getState().insertSet(exIdx, setIdx, gone),
              durationMs: 3200,
            });
          }}
          style={styles.delete}
        >
          <Text style={[styles.deleteText, { color: c.danger }]}>{t('deleteSet')}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 18 },
  title: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4, marginBottom: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 15,
    paddingVertical: 13,
    marginBottom: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { fontSize: 14, fontWeight: '600' },
  info: { fontSize: 12, fontWeight: '500', lineHeight: 16.2, marginTop: 2 },
  done: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  doneText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
  delete: { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  deleteText: { fontSize: 13.5, fontWeight: '700' },
});
