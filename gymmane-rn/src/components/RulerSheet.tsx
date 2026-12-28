import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { useT } from '../i18n/useT';
import { RulerPicker } from './RulerPicker';
import { PrimaryButton } from './kit';

/**
 * Dart's `askRuler` from lib/widgets/ruler_picker.dart: a sheet with the
 * label, the value large, the wheel, and Done.
 *
 * This began life as the session screen's ValueSheet. It is the same thing
 * Dart calls from eight places — set values, measurements, age, height,
 * bodyweight — so it lives here rather than under one feature.
 */
export interface RulerRequest {
  title: string;
  value: number;
  min: number;
  max: number;
  step: number;
  majorEvery?: number;
  /** Appended to the big readout, as Dart's `unit` is. */
  unit?: string;
  /** The whole readout, unit included — Dart's `format`. */
  label?: (v: number) => string;
  /** Dart draws the height ruler vertically. */
  vertical?: boolean;
  onSave: (v: number) => void;
}

export function RulerSheet({
  request,
  onClose,
}: {
  request: RulerRequest;
  onClose: () => void;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const [v, setV] = useState(request.value);

  const readout =
    request.label != null
      ? request.label(v)
      : request.unit != null
        ? `${v} ${request.unit}`
        : String(v);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 16 }} />
        <Text style={[styles.title, { color: c.textTertiary }]}>{request.title}</Text>
        <View style={{ height: 10 }} />
        <Text style={[styles.value, { color: c.text }]}>{readout}</Text>
        <View style={{ height: 10 }} />
        <RulerPicker
          value={v}
          min={request.min}
          max={request.max}
          step={request.step}
          majorEvery={request.majorEvery ?? 10}
          vertical={request.vertical ?? false}
          height={request.vertical === true ? 120 : 86}
          label={request.label}
          onChange={setV}
        />
        <View style={{ height: 18 }} />
        <PrimaryButton
          label={t('done')}
          onPress={() => {
            request.onSave(v);
            onClose();
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.5, textAlign: 'center' },
  value: { fontSize: 34, fontWeight: '800', textAlign: 'center' },
});
