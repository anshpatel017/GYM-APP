import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { kMuscles } from '../../catalog/muscles';
import { kDifficulties, kEquipment } from '../../catalog/exercises';
import { difficultyLabel, equipmentLabel, muscleLabel } from '../../catalog/labels';
import { Ph } from '../../icons/Ph';

/** Dart kindOf's four buckets, with their ARB labels. */
const KINDS: ReadonlyArray<readonly [string, string]> = [
  ['strength', 'kindStrength'],
  ['calisthenics', 'kindCalisthenics'],
  ['cardio', 'kindCardio'],
  ['stretch', 'kindStretch'],
];

/**
 * The library filter sheet, ported from showExerciseFilters in
 * lib/screens/exercises_screen.dart: the toggles across the top, then muscle,
 * equipment, level and type.
 */
export function FilterSheet({ onClose }: { onClose: () => void }): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  // One selector per field. A selector returning a fresh object would compare
  // unequal on every render and loop forever (React error #185).
  const s = {
    muscle: useStore((st) => st.exMuscle),
    equipment: useStore((st) => st.exEquipment),
    difficulty: useStore((st) => st.exDifficulty),
    kind: useStore((st) => st.exKind),
    fav: useStore((st) => st.exFavouritesOnly),
    archived: useStore((st) => st.exArchivedOnly),
    noGear: useStore((st) => st.exNoGearOnly),
    mine: useStore((st) => st.exMineOnly),
  };
  const places = useStore((st) => st.data?.collections.places) ?? [];
  const activePlaceId = useStore((st) => st.data?.settings.activePlaceId) ?? '';
  const g = store.getState();

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={styles.head}>
          <Text style={[styles.title, { color: c.text }]}>{t('filters')}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('clearFilters')}
            onPress={() => g.clearExFilters()}
            hitSlop={8}
          >
            <Text style={[styles.clear, { color: c.accent }]}>{t('clearFilters')}</Text>
          </Pressable>
        </View>

        <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingTop: 14 }}>
          <View style={styles.chips}>
            <Toggle c={c} label={t('favouritesOnly')} on={s.fav} onPress={() => g.toggleFavouritesFilter()} />
            <Toggle c={c} label={t('noGearOnly')} on={s.noGear} onPress={() => g.toggleNoGearFilter()} />
            <Toggle c={c} label={t('mineOnly')} on={s.mine} onPress={() => g.toggleMineFilter()} />
            <Toggle c={c} label={t('archivedFilter')} on={s.archived} onPress={() => g.toggleArchivedFilter()} />
          </View>

          {/* Dart _chipRow(placeFilterLabel): All, a chip per place, then a
              way through to Places. The active place is what the Filters
              badge counts, so it belongs in the sheet that sets it. */}
          <Label c={c}>{t('placeFilterLabel')}</Label>
          <View style={styles.chips}>
            <Toggle
              c={c}
              label={t('placeAll')}
              on={activePlaceId === ''}
              onPress={() => g.setActivePlace('')}
            />
            {places.map((place) => (
              <Toggle
                key={place.id}
                c={c}
                label={place.name}
                on={activePlaceId === place.id}
                onPress={() => g.setActivePlace(place.id)}
              />
            ))}
            <Toggle
              c={c}
              label={places.length === 0 ? t('placeNew') : '+'}
              on={false}
              onPress={() => {
                onClose();
                g.goPlaces();
              }}
            />
          </View>

          <Label c={c}>{t('muscleFilter')}</Label>
          <Chips
            c={c}
            items={kMuscles.map((m) => [m.id, muscleLabel(m.id, t)] as const)}
            active={s.muscle}
            onPick={(id) => g.setMuscleFilter(id)}
          />

          <Label c={c}>{t('equipmentLabel')}</Label>
          <Chips
            c={c}
            items={kEquipment.map((e) => [e, equipmentLabel(e, t)] as const)}
            active={s.equipment}
            onPick={(e) => g.setEquipmentFilter(e)}
          />

          <Label c={c}>{t('levelFilter')}</Label>
          <Chips
            c={c}
            items={kDifficulties.map((d) => [d, difficultyLabel(d, t)] as const)}
            active={s.difficulty}
            onPick={(d) => g.setDifficultyFilter(d)}
          />

          <Label c={c}>{t('kindLabel')}</Label>
          <Chips
            c={c}
            items={KINDS.map(([k, key]) => [k, t(key)] as const)}
            active={s.kind}
            onPick={(k) => g.setKindFilter(k)}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}

function Label({ c, children }: { c: ReturnType<typeof useTheme>; children: React.ReactNode }): React.JSX.Element {
  return <Text style={[styles.label, { color: c.textTertiary }]}>{String(children).toUpperCase()}</Text>;
}

function Toggle({
  c,
  label,
  on,
  onPress,
}: {
  c: ReturnType<typeof useTheme>;
  label: string;
  on: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: on ? c.ember : c.bgRaised2 }]}
    >
      {on ? <Ph name="check" weight="bold" size={12} color={c.onEmber} /> : null}
      <Text style={[styles.chipText, { color: on ? c.onEmber : c.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

function Chips({
  c,
  items,
  active,
  onPick,
}: {
  c: ReturnType<typeof useTheme>;
  items: ReadonlyArray<readonly [string, string]>;
  active: string | null;
  onPick: (id: string) => void;
}): React.JSX.Element {
  return (
    <View style={styles.chips}>
      {items.map(([id, label]) => {
        const on = id === active;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            onPress={() => onPick(id)}
            style={[styles.chip, { backgroundColor: on ? c.ember : c.bgRaised2 }]}
          >
            <Text style={[styles.chipText, { color: on ? c.onEmber : c.textSecondary }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 19, fontWeight: '800' },
  clear: { fontSize: 13, fontWeight: '700' },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, marginTop: 18, marginBottom: 8, marginLeft: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 100,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  chipText: { fontSize: 12.5, fontWeight: '700' },
});
