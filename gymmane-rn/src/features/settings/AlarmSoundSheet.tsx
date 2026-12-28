import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { Ph, type PhName } from '../../icons/Ph';
import { pickAudioFile } from '../../platform/clipboard';
import {
  clearAlarmSound,
  importAlarmSound,
  probeAudioSeconds,
} from '../../platform/alarmStore';
import { MAX_ALARM_SECONDS, isSupportedAudio } from '../../media/alarmNaming';
import { previewRestSound } from '../../services/restAlarm';

/**
 * The custom rest-alarm sound, ported from settings_screen.dart's
 * _AlarmSoundSheet + _pickAlarmSound:
 *
 *   play the current sound · choose one · reset (only when one is set)
 *
 * Dart's checks are kept in order: an unreadable file and one longer than
 * AlarmStore.maxDuration are both refused, with their own messages.
 */
export function AlarmSoundSheet({ onClose }: { onClose: () => void }): React.JSX.Element {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const current = useStore((s) => s.data?.settings.alarmSound ?? null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const choose = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const picked = await pickAudioFile();
      if (picked == null) return;
      if (!isSupportedAudio(picked.name)) {
        setNote(t('alarmInvalid'));
        return;
      }
      const seconds = await probeAudioSeconds(picked.uri);
      if (seconds == null) {
        setNote(t('alarmInvalid'));
        return;
      }
      if (seconds > MAX_ALARM_SECONDS) {
        setNote(t('alarmTooLong'));
        return;
      }
      const basename = await importAlarmSound(picked.uri);
      if (basename == null) {
        setNote(t('alarmInvalid'));
        return;
      }
      store.getState().setAlarmSound(basename, picked.name);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const reset = async (): Promise<void> => {
    await clearAlarmSound();
    store.getState().setAlarmSound(null, null);
    onClose();
  };

  const Row = ({
    icon,
    label,
    onPress,
    danger = false,
  }: {
    icon: PhName;
    label: string;
    onPress: () => void;
    danger?: boolean;
  }): React.JSX.Element => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={busy}
      onPress={onPress}
      style={[styles.row, { borderColor: c.border, opacity: busy ? 0.5 : 1 }]}
    >
      <Ph name={icon} size={18} color={danger ? c.danger : c.textSecondary} />
      <Text style={[styles.rowLabel, { color: danger ? c.danger : c.text }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>{t('alarmSound')}</Text>

        {note != null ? (
          <Text style={[styles.note, { color: c.danger }]}>{note}</Text>
        ) : null}

        <View style={{ height: 14 }} />
        <Row icon="speakerHigh" label={t('alarmPreview')} onPress={() => void previewRestSound()} />
        <Row icon="folderSimple" label={t('alarmChoose')} onPress={() => void choose()} />
        {/* Dart only offers the reset when a custom sound is actually set. */}
        {current != null ? (
          <Row icon="arrowCounterClockwise" label={t('alarmReset')} onPress={() => void reset()} danger />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: '#00000088' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  title: { fontSize: 21, fontWeight: '700' },
  note: { fontSize: 13, fontWeight: '600', marginTop: 10, lineHeight: 18 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: 15, fontWeight: '600' },
});
