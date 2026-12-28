import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { Units } from '../../utils/units';
import { fmt } from '../../utils/num';
import { defaultPlateSteps } from '../../utils/calculators';
import { platePairs } from '../../catalog/library';
import { Ph } from '../../icons/Ph';

/**
 * Port of the plate sheet in lib/screens/places_screen.dart: the bar this
 * place has, and how many pairs of each plate. The blob already carried
 * `p` and `b` per place and the plate hint in a session already read them,
 * but nothing in RN could set either.
 */
export function PlateSheet({
  placeId,
  onClose,
}: {
  placeId: string;
  onClose: () => void;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  if (data == null) return null;

  const place = data.collections.places.find((p) => p.id === placeId);
  if (place == null) return null;
  const units = new Units(data.settings);
  const sizes = defaultPlateSteps(units.isLb);
  // Dart: the sheet works in display units and converts on the way in.
  const bar = place.bar == null ? (units.isLb ? 45 : 20) : units.toDisplayWeight(place.bar);

  /**
   * Dart platePairs, read from the live store rather than this render's copy
   * so two quick taps on a stepper do not both act on the same number.
   */
  const pairsOf = (displaySize: number, live = false): number => {
    const from = live ? store.getState().data : data;
    const cur = from?.collections.places.find((x) => x.id === placeId);
    if (cur == null) return 0;
    return platePairs(cur, units.fromDisplayWeight(displaySize));
  };

  /** Same, for the bar: the value a tap should move from. */
  const liveBar = (): number => {
    const cur = store.getState().data?.collections.places.find((x) => x.id === placeId);
    const kg = cur?.bar;
    return kg == null ? (units.isLb ? 45 : 20) : units.toDisplayWeight(kg);
  };

  const step = (label: string, up: boolean, onPress: () => void): React.JSX.Element => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}
    >
      <Ph name={up ? 'plus' : 'minus'} weight="bold" size={13} color={c.text} />
    </Pressable>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 18 }} />
        <Text style={[styles.title, { color: c.text }]}>{t('placePlates')}</Text>
        <View style={{ height: 4 }} />
        <Text style={[styles.sub, { color: c.textSecondary }]}>{place.name}</Text>
        <View style={{ height: 20 }} />

        <View style={styles.row}>
          <Text style={[styles.rowLabel, { color: c.text, flex: 1 }]}>{t('barWeight')}</Text>
          {step('bar down', false, () =>
            store.getState().setPlaceBar(placeId, units.fromDisplayWeight(liveBar() - units.plateStep)),
          )}
          <Text style={[styles.rowValue, { color: c.text }]}>{`${fmt(bar)} ${units.units}`}</Text>
          {step('bar up', true, () =>
            store.getState().setPlaceBar(placeId, units.fromDisplayWeight(liveBar() + units.plateStep)),
          )}
        </View>

        <View style={{ height: 18 }} />
        <View style={styles.row}>
          <Text style={[styles.kicker, { color: c.textTertiary, flex: 1 }]}>{t('platePairs')}</Text>
          {place.plates.size > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('platesAll')}
              onPress={() => store.getState().clearPlates(placeId)}
              hitSlop={8}
            >
              <Text style={[styles.clear, { color: c.accent }]}>{t('platesAll')}</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={{ height: 10 }} />

        <ScrollView style={{ maxHeight: 300 }}>
          {sizes.map((size) => {
            const pairs = pairsOf(size);
            return (
              <View key={size} style={[styles.row, { paddingVertical: 7 }]}>
                <Text style={[styles.rowLabel, { color: c.text, flex: 1 }]}>
                  {`${fmt(size)} ${units.units}`}
                </Text>
                {step(`${size} down`, false, () =>
                  store.getState().setPlatePairs(placeId, units.fromDisplayWeight(size), pairsOf(size, true) - 1),
                )}
                <Text style={[styles.pairs, { color: pairs > 0 ? c.text : c.textTertiary }]}>
                  {pairs}
                </Text>
                {step(`${size} up`, true, () =>
                  store.getState().setPlatePairs(placeId, units.fromDisplayWeight(size), pairsOf(size, true) + 1),
                )}
              </View>
            );
          })}
        </ScrollView>

        <View style={{ height: 12 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('done')}
          onPress={onClose}
          style={[styles.primary, { backgroundColor: c.ember }]}
        >
          <Text style={[styles.primaryText, { color: c.onEmber }]}>{t('done')}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { fontSize: 14, fontWeight: '700', letterSpacing: 2, textAlign: 'center' },
  sub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center' },
  kicker: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  clear: { fontSize: 12, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowLabel: { fontSize: 14, fontWeight: '600' },
  rowValue: { fontSize: 14, fontWeight: '700', minWidth: 66, textAlign: 'center' },
  pairs: { fontSize: 14, fontWeight: '700', minWidth: 34, textAlign: 'center' },
  stepBtn: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  primary: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 14, fontWeight: '800', letterSpacing: 1 },
});
