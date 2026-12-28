import React from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { shortDateYear } from '../../utils/dates';
import { medalAsset } from '../../catalog/medalAssets';
import { medalShort, type AwardState } from '../../stats/awardState';

/**
 * Dart `showMedalSheet` (lib/widgets/medal_shelf.dart): the medal big, its
 * name and the line that says what it is for, then either the day you earned
 * it or how far along you are.
 *
 * Tapping a medal did nothing before, so the description line — the only
 * place that says what an award actually asks of you — was unreachable.
 *
 * Dart's sheet uses `MedalSpin`, the live shader medal you can drag; that is
 * B21's parked difference, so this shows the same pre-rendered artwork the
 * grid does and leaves out the "drag to spin" hint rather than inviting a
 * gesture that does nothing.
 */
export function MedalSheet({
  award,
  onClose,
}: {
  award: AwardState;
  onClose: () => void;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const art = medalAsset(award.id, !award.earned);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 24 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        {art != null ? (
          <Image source={art} style={styles.medal} resizeMode="contain" />
        ) : (
          <View style={styles.medal} />
        )}
        <Text style={[styles.name, { color: c.text }]}>{award.name}</Text>
        <Text style={[styles.line, { color: c.textSecondary }]}>{award.line}</Text>

        {award.earned && award.date != null ? (
          <Text style={[styles.meta, { color: c.textTertiary }]}>
            {t('awardWonOn', { date: shortDateYear(award.date, locale) })}
          </Text>
        ) : (
          <View style={styles.progressBox}>
            <View style={[styles.track, { backgroundColor: c.bgRaised2 }]}>
              <View
                style={[
                  styles.fill,
                  { backgroundColor: c.textSecondary, width: `${Math.round(award.progress * 100)}%` },
                ]}
              />
            </View>
            <Text style={[styles.meta, { color: c.textTertiary, marginTop: 10 }]}>
              {`${medalShort(award.value)} / ${medalShort(award.goal)}`}
            </Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 10,
    alignItems: 'center',
  },
  grabber: { width: 38, height: 4, borderRadius: 2, marginBottom: 22 },
  // Dart's is a flat 236; this one shrinks on a short screen so the name
  // and the line below it never fall off the bottom of the sheet.
  medal: { width: '62%', maxWidth: 236, aspectRatio: 1 },
  name: { fontSize: 21, fontWeight: '500', textAlign: 'center', marginTop: 22 },
  line: { fontSize: 13, fontWeight: '500', lineHeight: 18.85, textAlign: 'center', marginTop: 8 },
  meta: { fontSize: 12.5, fontWeight: '600', marginTop: 18 },
  progressBox: { alignItems: 'center', marginTop: 18 },
  track: { width: 190, height: 5, borderRadius: 100, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 100 },
});
