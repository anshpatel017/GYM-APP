import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { awardsList, medalShort, type AwardState } from '../../stats/awardState';
import { MedalSheet } from './MedalSheet';
import { shortDateYear } from '../../utils/format';
import { useT } from '../../i18n/useT';
import { ScreenHeader } from '../../components/kit';
import { medalAsset } from '../../catalog/medalAssets';

/**
 * Medals, ported from lib/screens/awards_screen.dart: the ones you have in a
 * grid under "Earned", then the rest under "Locked", each section with its
 * own count.
 */
export function AwardsScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();

  const list = useMemo(() => (data == null ? [] : awardsList(data)), [data]);
  const [showing, setShowing] = useState<string | null>(null);
  React.useEffect(() => {
    store.getState().markAwardsSeen();
  }, []);
  if (data == null) return null;

  const won = list.filter((a) => a.earned);
  const left = list.filter((a) => !a.earned);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <ScreenHeader title={t('awardsTitle')} onBack={() => store.getState().popRoute('settings')} />

        {won.length > 0 ? (
          <>
            <Section label={t('awardsEarned')} count={won.length} c={c} first />
            <Grid list={won} c={c} onPick={setShowing} />
          </>
        ) : null}

        {left.length > 0 ? (
          <>
            <Section label={t('awardsLocked')} count={left.length} c={c} first={won.length === 0} />
            <Grid list={left} c={c} onPick={setShowing} />
          </>
        ) : null}
      </ScrollView>

      {/* Dart's _card has an onTap; ours had none, so the line that says what
          each medal is for could not be read anywhere. */}
      {showing != null ? (
        <MedalSheet
          award={list.find((a) => a.id === showing) as AwardState}
          onClose={() => setShowing(null)}
        />
      ) : null}
    </View>
  );
}

/** Dart _section: the label with its count beside it, not shouted. */
function Section({
  label,
  count,
  c,
  first,
}: {
  label: string;
  count: number;
  c: GymColors;
  first: boolean;
}): React.JSX.Element {
  return (
    <View style={[styles.section, { marginTop: first ? 22 : 30 }]}>
      <Text style={[styles.sectionLabel, { color: c.text }]}>{label}</Text>
      <Text style={[styles.sectionCount, { color: c.textTertiary }]}>{count}</Text>
    </View>
  );
}

function Grid({
  list,
  c,
  onPick,
}: {
  list: AwardState[];
  c: GymColors;
  onPick: (id: string) => void;
}): React.JSX.Element {
  return (
    <View style={styles.grid}>
      {list.map((a) => (
        <AwardTile key={a.id} a={a} c={c} onPress={() => onPick(a.id)} />
      ))}
    </View>
  );
}

/**
 * Dart _card: the medal, its name, and underneath either the day you won it
 * or how far along you are.
 */
function AwardTile({
  a,
  c,
  onPress,
}: {
  a: AwardState;
  c: GymColors;
  onPress: () => void;
}): React.JSX.Element {
  const art = medalAsset(a.id, !a.earned);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a.name}
      onPress={onPress}
      style={[styles.tile, { backgroundColor: c.bgRaised }]}
    >
      {art != null ? <Image source={art} style={styles.medal} resizeMode="contain" /> : <View style={styles.medal} />}
      <Text numberOfLines={2} style={[styles.tileName, { color: a.earned ? c.text : c.textSecondary }]}>
        {a.name}
      </Text>
      <Text style={[styles.tileMeta, { color: c.textTertiary }]}>
        {a.earned && a.date != null
          ? shortDateYear(a.date)
          : `${medalShort(a.value)} / ${medalShort(a.goal)}`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionLabel: { fontSize: 19, fontWeight: '500' },
  sectionCount: { fontSize: 16, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14 },
  tile: {
    // Dart's grid is 2 across at a 0.86 aspect, spacing 12. No flexGrow:
    // a lone medal takes one cell, not the whole row.
    width: '47%',
    aspectRatio: 0.86,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Dart wraps the 96px medal in a FittedBox, so it shrinks to the cell.
  medal: { flex: 1, width: '100%', maxHeight: 96 },
  tileName: { fontSize: 14, marginTop: 14, textAlign: 'center' },
  tileMeta: { fontSize: 11.5, fontWeight: '600', marginTop: 4 },
});
