import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { heatRamp, kHeatTones } from '../../theme/heat';
import { Ph } from '../../icons/Ph';

/**
 * Port of _HeatToneSheet in lib/screens/progress_screen.dart: the four ramps
 * the activity map and the body map can be painted with. Tapping one applies
 * it straight away, so the grid behind the sheet changes as you choose.
 */
export function HeatToneSheet({ onClose }: { onClose: () => void }): React.JSX.Element | null {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const tone = useStore((s) => s.data?.settings.heatTone) ?? 'ember';

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, borderColor: c.border, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 16 }} />
        <Text style={[styles.title, { color: c.text }]}>{t('heatToneTitle')}</Text>
        <View style={{ height: 8 }} />
        <Text style={[styles.hint, { color: c.textSecondary }]}>{t('heatToneHint')}</Text>
        <View style={{ height: 20 }} />
        {kHeatTones.map((id) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected: tone === id }}
            accessibilityLabel={t('heatToneName', { id })}
            onPress={() => store.getState().setHeatTone(id)}
            style={[
              styles.row,
              { backgroundColor: c.bgRaised2, borderColor: tone === id ? c.text : 'transparent' },
            ]}
          >
            {heatRamp(c, id).map((tint, i) => (
              <View key={i} style={[styles.swatch, { backgroundColor: tint }]} />
            ))}
            <View style={{ width: 8 }} />
            <Text style={[styles.name, { color: c.text, flex: 1 }]}>{t('heatToneName', { id })}</Text>
            {tone === id ? <Ph name="check" weight="bold" size={16} color={c.text} /> : null}
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { fontSize: 19, fontWeight: '700', textAlign: 'center' },
  hint: { fontSize: 12.5, fontWeight: '500', textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.4,
  },
  swatch: { width: 20, height: 20, borderRadius: 6, marginRight: 6 },
  name: { fontSize: 14, fontWeight: '600' },
});
