import React, { useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { filteredExercises } from '../../catalog/library';
import type { Exercise } from '../../models/exercise';
import { useT, useLocale, type TFunction } from '../../i18n/useT';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { difficultyLabel, equipmentLabel, muscleLabel } from '../../catalog/labels';
import { Ic, SvgPathIcon } from '../../icons/Ic';
import { ExerciseArt } from '../../components/ExerciseArt';
import { CreateExerciseSheet } from './CreateExerciseSheet';
import { FilterSheet } from './FilterSheet';
import { Ph } from '../../icons/Ph';
import { RoundAction, SearchField } from '../../components/kit';
import { titleCase } from '../../utils/format';

/**
 * Exercise Library. Lists the full 448-exercise catalog with live search (the
 * ported matcher), the grouped muscle sections from exercises_screen.dart and
 * the full filter set behind the Filters pill.
 */
export function LibraryScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const query = useStore((s) => s.exSearch);
  const muscle = useStore((s) => s.exMuscle);
  const equipment = useStore((s) => s.exEquipment);
  const difficulty = useStore((s) => s.exDifficulty);
  const kind = useStore((s) => s.exKind);
  const fav = useStore((s) => s.exFavouritesOnly);
  const archivedOnly = useStore((s) => s.exArchivedOnly);
  const noGear = useStore((s) => s.exNoGearOnly);
  const mine = useStore((s) => s.exMineOnly);
  const favorites = useStore((s) => s.data?.settings.favorites);
  // Dart favouriteCount: how many exercises you have starred.
  const favouriteCount = Object.values(favorites ?? {}).filter(Boolean).length;
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const [creating, setCreating] = useState(false);
  const [filtering, setFiltering] = useState(false);
  // Dart _deep: the back-to-top button appears once you are 900px down.
  const listRef = useRef<FlatList<Exercise>>(null);
  const deep = useRef(new Animated.Value(0)).current;
  const isDeep = useRef(false);
  const locale = useLocale();

  const list = useMemo(
    () =>
      data == null
        ? []
        : filteredExercises(data, {
            query,
            muscle,
            equipment,
            difficulty,
            kind,
            favouritesOnly: fav,
            archivedOnly,
            noGearOnly: noGear,
            mineOnly: mine,
            locale,
          }),
    [data, query, muscle, equipment, difficulty, kind, fav, archivedOnly, noGear, mine, locale],
  );

  if (data == null) return null;
  // Dart _activeFilters: the badge on the Filters pill counts only what the
  // sheet sets. Cardio, favourites, no-kit, mine and archived are left out
  // because each has its own chip beside the pill.
  const activeCount =
    (data.settings.activePlaceId !== '' ? 1 : 0) +
    (muscle != null ? 1 : 0) +
    (equipment != null ? 1 : 0) +
    (difficulty != null ? 1 : 0) +
    (kind != null && kind !== 'cardio' ? 1 : 0);
  // Dart anyOn, which is what shows the Clear chip. Note the search text is
  // not part of it, though clearing does empty the field.
  const anyFilter =
    activeCount > 0 || kind != null || noGear || fav || mine || archivedOnly;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 16 }}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: c.text }]}>{titleCase(t('exercisesCaps'))}</Text>
            {/* Dart passes `list.length` -- the filtered count, so the
                subtitle answers "how many am I looking at", not "how many
                exist". */}
            <Text style={[styles.count, { color: c.textSecondary }]}>
              {t('libraryCount', { n: list.length })}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('newExercise')}
            onPress={() => setCreating(true)}
            style={[styles.addBtn, { backgroundColor: c.bgRaised, borderColor: c.border }]}
          >
            <Ph name="plus" size={17} color={c.text} />
          </Pressable>
        </View>
      </View>

      <View style={styles.searchRow}>
        <View style={{ flex: 1 }}>
          <SearchField
            value={query}
            onChange={(v) => store.getState().setExSearch(v)}
            placeholder={t('searchExercises')}
          />
        </View>
      </View>

      {/* Dart _quickChips: the Filters pill, then one-tap shortcuts for the
          filters people reach for most. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.quickScroll}
        contentContainerStyle={styles.quickRow}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('filters')}
          onPress={() => setFiltering(true)}
          style={[styles.pill, { backgroundColor: activeCount > 0 ? c.ember : c.bgRaised2 }]}
        >
          <Ph name="slidersHorizontal" size={14} color={activeCount > 0 ? c.onEmber : c.textSecondary} />
          <Text style={[styles.pillText, { color: activeCount > 0 ? c.onEmber : c.textSecondary }]}>
            {activeCount > 0 ? `${t('filters')} · ${activeCount}` : t('filters')}
          </Text>
        </Pressable>

        <QuickChip
          c={c}
          label={
            favouriteCount > 0 ? `${t('favouritesOnly')} · ${favouriteCount}` : t('favouritesOnly')
          }
          on={fav}
          onPress={() => store.getState().toggleFavouritesFilter()}
        />
        <QuickChip
          c={c}
          label={t('noGearOnly')}
          on={noGear}
          onPress={() => store.getState().toggleNoGearFilter()}
        />
        <QuickChip
          c={c}
          label={t('kindCardio')}
          on={kind === 'cardio'}
          onPress={() => store.getState().setKindFilter('cardio')}
        />
        {data.collections.custom.length > 0 || mine ? (
          <QuickChip
            c={c}
            label={t('mineOnly')}
            on={mine}
            onPress={() => store.getState().toggleMineFilter()}
          />
        ) : null}
        {data.settings.archived.length > 0 ? (
          <QuickChip
            c={c}
            label={`${t('archivedFilter')} · ${data.settings.archived.length}`}
            on={archivedOnly}
            onPress={() => store.getState().toggleArchivedFilter()}
          />
        ) : null}
        {anyFilter ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('clearFilters')}
            onPress={() => store.getState().clearExFilters()}
            style={[styles.pill, { paddingHorizontal: 10 }]}
          >
            <Text style={[styles.pillText, { color: c.accent }]}>{t('clearFilters')}</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <FlatList
        ref={listRef}
        data={list}
        keyExtractor={(e) => e.id}
        scrollEventThrottle={64}
        onScroll={(e) => {
          const next = e.nativeEvent.contentOffset.y > 900;
          if (next === isDeep.current) return;
          isDeep.current = next;
          Animated.timing(deep, { toValue: next ? 1 : 0, duration: 220, useNativeDriver: true }).start();
        }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={12}
        windowSize={7}
        renderItem={({ item, index }) => {
          // Dart: a muscle header opens each run, and the run is one rounded card.
          const first = index === 0 || list[index - 1]?.primary !== item.primary;
          const last = index === list.length - 1 || list[index + 1]?.primary !== item.primary;
          return (
            <>
              {first ? (
                <Text style={[styles.groupHeader, { color: c.textTertiary, marginTop: index === 0 ? 2 : 22 }]}>
                  {muscleLabel(item.primary, t).toUpperCase()}
                </Text>
              ) : null}
              <Row
                exercise={item}
                c={c}
                t={t}
                fav={favorites?.[item.id] === true}
                first={first}
                last={last}
              />
            </>
          );
        }}
        ListEmptyComponent={
          <Empty
            c={c}
            t={t}
            noFavourites={fav && favouriteCount === 0}
            onClear={() => store.getState().clearExFilters()}
          />
        }
      />

      {/* Dart: right 20, bottom 112, fading and scaling in over 220ms. */}
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.toTop,
          { opacity: deep, transform: [{ scale: deep.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] },
        ]}
      >
        <RoundAction
          size={44}
          filled
          label={t('backToTop')}
          onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}
        >
          <Ph name="arrowUp" weight="bold" size={18} color={c.onEmber} />
        </RoundAction>
      </Animated.View>

      {filtering ? <FilterSheet onClose={() => setFiltering(false)} /> : null}

      {creating ? (
        <CreateExerciseSheet
          initialName={query}
          onClose={() => setCreating(false)}
          onSaved={(id) => store.getState().openExercise(id)}
        />
      ) : null}
    </View>
  );
}

function Row({
  exercise,
  c,
  t,
  fav,
  first,
  last,
}: {
  exercise: Exercise;
  c: GymColors;
  t: TFunction;
  fav: boolean;
  first: boolean;
  last: boolean;
}): React.JSX.Element {
  const locale = useLocale();
  const name = localizedExerciseName(exercise.id, locale, exercise.name);
  const sub = `${equipmentLabel(exercise.equipment, t)} · ${difficultyLabel(exercise.difficulty, t)}`;
  return (
    <View
      style={{
        backgroundColor: c.bgRaised,
        borderTopLeftRadius: first ? 20 : 0,
        borderTopRightRadius: first ? 20 : 0,
        borderBottomLeftRadius: last ? 20 : 0,
        borderBottomRightRadius: last ? 20 : 0,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        onPress={() => store.getState().openExercise(exercise.id)}
        style={styles.item}
      >
        <ExerciseArt slug={exercise.art} size={52} radius={15} bordered={false} />
        <View style={{ flex: 1, marginLeft: 13 }}>
          <Text numberOfLines={1} style={[styles.itemName, { color: c.text }]}>
            {name}
          </Text>
          <Text numberOfLines={1} style={[styles.itemSub, { color: c.textSecondary }]}>
            {sub}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('favouritesOnly')}
          accessibilityState={{ selected: fav }}
          onPress={() => store.getState().toggleFavorite(exercise.id)}
          hitSlop={10}
          style={{ padding: 10 }}
        >
          {/* Dart stacks the filled star under the outline, so a favourite
              reads as filled rather than merely tinted. */}
          <View style={{ width: 18, height: 18 }}>
            {fav ? (
              <View style={StyleSheet.absoluteFill}>
                <SvgPathIcon paths={Ic.starFill} size={18} color={c.accent} />
              </View>
            ) : null}
            <SvgPathIcon paths={Ic.star} size={18} color={fav ? c.accent : c.textTertiary} />
          </View>
        </Pressable>
      </Pressable>
      {last ? null : <View style={[styles.divider, { backgroundColor: c.border }]} />}
    </View>
  );
}

/**
 * Dart `_empty`: a glyph, a headline, a hint and a way out. Favourites-only
 * with nothing starred gets its own wording and the star rather than the
 * magnifier, because "no exercises found" would be misleading there.
 */
function Empty({
  c,
  t,
  noFavourites,
  onClear,
}: {
  c: GymColors;
  t: TFunction;
  noFavourites: boolean;
  onClear: () => void;
}): React.JSX.Element {
  return (
    <View style={styles.emptyBox}>
      <SvgPathIcon
        paths={noFavourites ? Ic.star : Ic.search}
        size={40}
        color={c.textTertiary}
      />
      <Text style={[styles.emptyTitle, { color: c.text }]}>
        {noFavourites ? t('noFavouritesYet') : t('noExercisesFound')}
      </Text>
      <Text style={[styles.emptyHint, { color: c.textSecondary }]}>
        {noFavourites ? t('noFavouritesHint') : t('noExercisesHint')}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('clearFilters')}
        onPress={onClear}
        style={styles.emptyAction}
      >
        <Text style={[styles.emptyActionText, { color: c.accent }]}>{t('clearFilters')}</Text>
      </Pressable>
    </View>
  );
}

/** Dart's quick chip: ember when the filter is on, muted when it is not. */
function QuickChip({
  c,
  label,
  on,
  onPress,
}: {
  c: GymColors;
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
      style={[styles.pill, { backgroundColor: on ? c.ember : c.bgRaised2 }]}
    >
      <Text style={[styles.pillText, { color: on ? c.onEmber : c.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toTop: { position: 'absolute', right: 20, bottom: 112 },
  header: { paddingHorizontal: 20 },
  addBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  // A horizontal ScrollView in a flex column gets squeezed flat on web, so
  // it carries its own box and the row style only lays the pills out.
  quickScroll: { flexGrow: 0, flexShrink: 0, marginTop: 10, marginBottom: 4 },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 100, paddingHorizontal: 14, paddingVertical: 7 },
  pillText: { fontSize: 12.5, fontWeight: '700' },
  groupHeader: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3, marginLeft: 4, marginBottom: 8 },
  divider: { height: 1, marginLeft: 77, opacity: 0.55 },
  title: { fontSize: 22, fontWeight: '800' },
  count: { fontSize: 13, fontWeight: '500', marginTop: 4 },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginTop: 14 },
  search: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  chipRow: { paddingHorizontal: 18, paddingVertical: 8, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 9,
    paddingBottom: 9,
    paddingLeft: 12,
    paddingRight: 6,
  },
  itemName: { fontSize: 14.5, fontWeight: '600' },
  itemSub: { fontSize: 12, fontWeight: '500', marginTop: 4 },
  // Dart _empty: 60 down the page, 20 in from the sides.
  emptyBox: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 15.5, fontWeight: '700', marginTop: 10 },
  emptyHint: { fontSize: 13, fontWeight: '500', textAlign: 'center', marginTop: 4 },
  emptyAction: { paddingHorizontal: 16, paddingVertical: 10, marginTop: 16 },
  emptyActionText: { fontSize: 13, fontWeight: '600' },
});
