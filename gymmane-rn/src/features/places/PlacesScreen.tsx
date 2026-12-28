import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { AskTextSheet, ConfirmSheet, ScreenHeader } from '../../components/kit';
import { kEquipment } from '../../catalog/exercises';
import { equipmentLabel } from '../../catalog/labels';
import { kPlacePresets, kPlacePresetGear, placeExerciseCount } from '../../catalog/library';
import { type GymPlace } from '../../models';
import { useT, type TFunction } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';
import { PlateSheet } from './PlateSheet';

/**
 * Dart l10n placePresetName (lib/l10n/l10n.dart:196): the preset's own name,
 * which is a switch over three ARB keys rather than a key of its own.
 */
function placePresetName(preset: string, t: TFunction): string {
  return preset === 'gym' ? t('placeGym') : preset === 'home' ? t('placeHome') : t('placeOutdoors');
}

/** Gym places, ported from lib/screens/places_screen.dart. */
export function PlacesScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  // Dart _rename(context, place): the same prompt makes a place and renames
  // one, so null here means "new".
  const [naming, setNaming] = useState<GymPlace | null | undefined>(undefined);
  if (data == null) return null;

  const places = data.collections.places;
  const activeId = data.settings.activePlaceId;
  const active = places.find((p) => p.id === activeId) ?? null;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <ScreenHeader
          title={t('places')}
          subtitle={active == null ? t('placeAll') : t('placeActive', { name: active.name })}
          onBack={() => store.getState().popRoute('settings')}
        />
        <Text style={[styles.hint, { color: c.textSecondary }]}>{t('placesHint')}</Text>

        {places.length === 0 ? <EmptyCard c={c} /> : null}

        {places.map((p) => (
          <PlaceCard key={p.id} place={p} active={p.id === activeId} c={c} onRename={() => setNaming(p)} />
        ))}

        {/* Dart's ghost "+ New place" row closes the list. */}
        <Pressable
          accessibilityRole="button"
          onPress={() => setNaming(null)}
          style={[styles.newRow, { borderColor: c.border }]}
        >
          <Ph name="plus" size={16} color={c.ember} />
          <Text style={[styles.newLabel, { color: c.text }]}>{t('placeNew')}</Text>
        </Pressable>
      </ScrollView>

      <AskTextSheet
        visible={naming !== undefined}
        title={naming == null ? t('placeNew') : t('editEntry')}
        initial={naming?.name ?? ''}
        hint={t('placeNamePlaceholder')}
        onSubmit={(name) => {
          const place = naming;
          setNaming(undefined);
          if (place == null) store.getState().setActivePlace(store.getState().addPlace(name));
          else store.getState().renamePlace(place.id, name);
        }}
        onCancel={() => setNaming(undefined)}
      />
    </View>
  );
}

/**
 * Dart _empty: the pitch, then one tap to start from a gym, a home or
 * outdoors with that kit already on.
 */
function EmptyCard({ c }: { c: GymColors }): React.JSX.Element {
  const t = useT();
  return (
    <View style={[styles.emptyCard, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
      <Text style={[styles.emptyTitle, { color: c.text }]}>{t('placeEmptyTitle')}</Text>
      <Text style={[styles.emptyBody, { color: c.textSecondary }]}>{t('placeEmptyBody')}</Text>
      <View style={styles.presetRow}>
        {kPlacePresets.map((preset) => (
          <Pressable
            key={preset}
            accessibilityRole="button"
            onPress={() =>
              store.getState().setActivePlace(store.getState().addPresetPlace(preset, placePresetName(preset, t)))
            }
            style={[styles.preset, { backgroundColor: c.bgRaised2, borderColor: c.border }]}
          >
            <Text numberOfLines={1} style={[styles.presetLabel, { color: c.text }]}>
              {placePresetName(preset, t)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function PlaceCard({
  place,
  active,
  c,
  onRename,
}: {
  place: GymPlace;
  active: boolean;
  c: GymColors;
  onRename: () => void;
}): React.JSX.Element {
  const data = useStore((s) => s.data);
  const t = useT();
  const [plates, setPlates] = useState(false);
  const [confirm, setConfirm] = useState(false);
  // Dart placeExercises(n): how much of the library this place can do.
  const count = data == null ? 0 : placeExerciseCount(data, place.equipment);
  const line = active
    ? `${t('placeActiveNow')} · ${t('placeExercises', { n: count })}`
    : `${t('placeExercises', { n: count })} · ${t('placeTapToUse')}`;

  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: active ? c.ember : c.border }]}>
      <View style={styles.cardTop}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: active }}
          onPress={() => store.getState().setActivePlace(place.id)}
          style={[
            styles.radio,
            { backgroundColor: active ? c.ember : 'transparent', borderColor: active ? c.ember : c.textTertiary },
          ]}
        >
          {active ? <Ph name="check" size={14} color={c.onEmber} /> : null}
        </Pressable>
        <Pressable style={{ flex: 1 }} onPress={() => store.getState().setActivePlace(place.id)}>
          <Text numberOfLines={1} style={[styles.placeName, { color: c.text }]}>
            {place.name}
          </Text>
          <Text numberOfLines={2} style={[styles.placeLine, { color: active ? c.ember : c.textTertiary }]}>
            {line}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('editEntry')} onPress={onRename} style={styles.iconBtn}>
          <Ph name="pencilSimple" size={16} color={c.textSecondary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('delete')}
          onPress={() => setConfirm(true)}
          style={styles.iconBtn}
        >
          <Ph name="trash" size={16} color={c.textTertiary} />
        </Pressable>
      </View>

      <View style={styles.cardBody}>
        <Text style={[styles.gearLabel, { color: c.textTertiary }]}>{t('placeGearLabel')}</Text>
        <View style={styles.chips}>
          {kEquipment.map((gear) => (
            <GearChip key={gear} place={place} gear={gear} c={c} />
          ))}
        </View>

        {/* Dart only offers the plate stock once the place has a barbell. */}
        {place.equipment.has('Barbell') ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('placePlates')}
            onPress={() => setPlates(true)}
            style={[styles.platesRow, { backgroundColor: c.bgRaised2 }]}
          >
            <Ph name="circlesThree" size={17} color={c.textSecondary} />
            <Text style={[styles.platesLabel, { color: c.text, flex: 1 }]}>{t('placePlates')}</Text>
            <Text style={[styles.platesValue, { color: c.textSecondary }]}>
              {place.plates.size === 0 ? t('platesAll') : t('platesOwned', { n: place.plates.size })}
            </Text>
            <Ph name="caretRight" size={14} color={c.textTertiary} />
          </Pressable>
        ) : null}
      </View>

      {plates ? <PlateSheet placeId={place.id} onClose={() => setPlates(false)} /> : null}
      <ConfirmSheet
        visible={confirm}
        title={t('placeDeleteTitle')}
        body={t('placeDeleteBody')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onConfirm={() => {
          setConfirm(false);
          store.getState().deletePlace(place.id);
        }}
        onCancel={() => setConfirm(false)}
      />
    </View>
  );
}

/** Dart _gearChip: Bodyweight is always on and cannot be turned off. */
function GearChip({ place, gear, c }: { place: GymPlace; gear: string; c: GymColors }): React.JSX.Element {
  const t = useT();
  const locked = gear === 'Bodyweight';
  const on = locked || place.equipment.has(gear);
  return (
    <Pressable
      accessibilityRole={locked ? undefined : 'button'}
      accessibilityState={{ selected: on }}
      disabled={locked}
      onPress={() => store.getState().togglePlaceEquipment(place.id, gear)}
      style={[styles.chip, { backgroundColor: on ? c.emberSoft : c.bgRaised2, borderColor: on ? c.ember : c.border }]}
    >
      <Ph name={on ? 'check' : 'plus'} size={10} color={on ? c.ember : c.textTertiary} />
      <Text style={[styles.chipText, { color: on ? c.text : c.textSecondary }]}>{equipmentLabel(gear, t)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 13, lineHeight: 19.5, marginTop: 12, marginBottom: 18 },

  emptyCard: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 20, marginBottom: 16 },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  emptyBody: { fontSize: 13, lineHeight: 19.5, marginTop: 6 },
  presetRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
  preset: { flex: 1, height: 44, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  presetLabel: { fontSize: 13, fontWeight: '600' },

  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, marginBottom: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingTop: 14, paddingRight: 12, paddingBottom: 10 },
  radio: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  placeName: { fontSize: 17, fontWeight: '700' },
  placeLine: { fontSize: 12, marginTop: 2 },
  iconBtn: { padding: 8 },

  cardBody: { paddingHorizontal: 16, paddingBottom: 16 },
  gearLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 100, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontSize: 12.5, fontWeight: '600' },

  platesRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  platesLabel: { fontSize: 13, fontWeight: '600' },
  platesValue: { fontSize: 12 },

  newRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, marginTop: 4 },
  newLabel: { fontSize: 13, fontWeight: '600', letterSpacing: 1 },
});
