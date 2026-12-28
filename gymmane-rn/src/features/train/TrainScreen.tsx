import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { BodyMap } from '../../components/BodyMap';
import { reviewExercises, trainSearchResults } from '../../catalog/library';
import { PrimaryButton, SearchField } from '../../components/kit';
import { useT, useLocale, type TFunction } from '../../i18n/useT';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { muscleLabel, equipmentLabel } from '../../catalog/labels';
import { kFilterEquipment } from '../../catalog/exercises';
import { lastSummaryFor } from '../../stats/lastTime';
import { ExerciseArt } from '../../components/ExerciseArt';
import { ExercisePreview } from '../../components/ExercisePreview';
import { CreateExerciseSheet } from '../library/CreateExerciseSheet';
import { titleCase } from '../../utils/format';
import { Ph } from '../../icons/Ph';
import { Ic, SvgPathIcon } from '../../icons/Ic';
import type { Exercise } from '../../models/exercise';

/**
 * Train, ported from lib/screens/train_screen.dart. Step 1 picks muscles on
 * the body map, or starts a warm-up or cardio session outright; step 2
 * reviews what was picked for you and starts the session. The picks live in
 * the store, as Dart's do, so the kind cards can seed them from outside.
 */
export function TrainScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const step = useStore((st) => st.trainStep);
  if (data == null) return null;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      {/* Dart's own bar: a round close on the left and a centred title. */}
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('cancel')}
          onPress={() => store.getState().goHome()}
          style={[styles.roundBtn, { backgroundColor: c.bgRaised }]}
        >
          <SvgPathIcon paths={Ic.closeThin} size={16} color={c.text} />
        </Pressable>
        <Text style={[styles.barTitle, { color: c.text }]}>{titleCase(t('train'))}</Text>
        <View style={{ width: 36 }} />
      </View>

      {step === 'review' ? <ReviewStep c={c} t={t} insets={insets.bottom} /> : <SelectStep c={c} t={t} />}
    </View>
  );
}

/** Dart _select: the body map, the chips, Continue, then the two kind cards. */
function SelectStep({ c, t }: { c: GymColors; t: TFunction }): React.JSX.Element {
  const selected = useStore((s) => s.selectedMuscles);
  const hasSel = selected.length > 0;

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 }}>
      <Text style={[styles.kicker, { color: c.textTertiary }]}>{t('step1')}</Text>
      <View style={{ height: 4 }} />
      {/* Dart prints these two straight from the ARB, still in capitals. */}
      <Text style={[styles.stepTitle, { color: c.text }]}>{t('chooseFocus')}</Text>
      <View style={{ height: 18 }} />

      <View style={[styles.mapCard, { backgroundColor: c.bgRaised }]}>
        <BodyMap selected={new Set(selected)} onToggle={(id) => store.getState().toggleMuscle(id)} />
      </View>
      <View style={{ height: 6 }} />
      <Text style={[styles.hint, { color: c.textTertiary }]}>{t('tapMuscles')}</Text>
      <View style={{ height: 14 }} />

      {/* Dart keeps a 38px gap here whether or not anything is picked. */}
      <View style={{ minHeight: 38, justifyContent: 'center' }}>
        {hasSel ? (
          <View style={styles.chips}>
            {selected.map((m) => (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityLabel={muscleLabel(m, t)}
                onPress={() => store.getState().toggleMuscle(m)}
                style={[styles.chip, { backgroundColor: c.emberSoft }]}
              >
                <Text style={[styles.chipText, { color: c.text }]}>{muscleLabel(m, t)}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      <View style={{ height: 18 }} />
      <PrimaryButton
        label={t('continueBtn')}
        bg={hasSel ? c.ember : c.bgRaised2}
        fg={hasSel ? c.onEmber : c.textTertiary}
        onPress={() => store.getState().trainContinue()}
      />

      <View style={{ height: 26 }} />
      <Text style={[styles.kicker, { color: c.textTertiary }]}>{t('orStartWith').toUpperCase()}</Text>
      <View style={{ height: 10 }} />
      <View style={{ flexDirection: 'row' }}>
        <KindCard
          c={c}
          icon="fire"
          title={t('warmupFocus')}
          hint={t('warmupFocusHint')}
          onPress={() => store.getState().startKindWorkout('warmup')}
        />
        <View style={{ width: 10 }} />
        <KindCard
          c={c}
          icon="heartbeat"
          title={t('cardioFocus')}
          hint={t('cardioFocusHint')}
          onPress={() => store.getState().startKindWorkout('cardio')}
        />
      </View>
    </ScrollView>
  );
}

/** Dart _kindCard. */
function KindCard({
  c,
  icon,
  title,
  hint,
  onPress,
}: {
  c: GymColors;
  icon: 'fire' | 'heartbeat';
  title: string;
  hint: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={[styles.kindCard, { backgroundColor: c.bgRaised }]}
    >
      <View style={[styles.kindIcon, { backgroundColor: c.accentSoft }]}>
        <Ph name={icon} size={19} color={c.accent} />
      </View>
      <View style={{ height: 14 }} />
      <Text style={[styles.kindTitle, { color: c.text }]}>{title}</Text>
      <View style={{ height: 3 }} />
      <Text style={[styles.kindHint, { color: c.textSecondary }]}>{hint}</Text>
    </Pressable>
  );
}

/** Dart _review: search, gear chips, the suggested picks, then the rest. */
function ReviewStep({
  c,
  t,
  insets,
}: {
  c: GymColors;
  t: TFunction;
  insets: number;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const locale = useLocale();
  const kind = useStore((s) => s.trainKind);
  const selected = useStore((s) => s.selectedMuscles);
  const picks = useStore((s) => s.sessionPicks);
  const seed = useStore((s) => s.pickSeed);
  const [query, setQuery] = useState('');
  const [gear, setGear] = useState<string | null>(null);
  const [preview, setPreview] = useState<Exercise | null>(null);
  const [creating, setCreating] = useState(false);

  const searching = query.trim().length > 0;
  const all = useMemo(() => {
    if (data == null) return [];
    return searching
      ? trainSearchResults(data, query, locale)
      : reviewExercises(data, kind, selected, picks, seed);
    // picks is in the deps so a pick outside the pool keeps showing.
  }, [data, searching, query, locale, kind, selected, picks, seed]);
  if (data == null) return null;

  // Dart gearHere: only the kinds of kit actually present in this list.
  const gearHere = kFilterEquipment.filter((e) => all.some((x) => x.equipment === e));
  const curGear = gear != null && gearHere.includes(gear) ? gear : null;
  const exercises = curGear == null ? all : all.filter((e) => e.equipment === curGear);
  const seeded = searching ? [] : exercises.filter((e) => seed.includes(e.id));
  const others = searching ? exercises : exercises.filter((e) => !seed.includes(e.id));

  const row = (ex: Exercise): React.JSX.Element => (
    <PickRow
      key={ex.id}
      ex={ex}
      c={c}
      t={t}
      locale={locale}
      picked={picks.includes(ex.id)}
      onPress={() => store.getState().togglePick(ex.id)}
      onPreview={() => setPreview(ex)}
    />
  );

  return (
    <>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 112 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.reviewHead}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('back')}
            onPress={() => store.getState().trainBack()}
            hitSlop={10}
          >
            <SvgPathIcon paths={Ic.chevronLeft} size={20} color={c.textSecondary} />
          </Pressable>
          <View style={{ width: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.kicker, { color: c.textTertiary }]}>{t('step2')}</Text>
            <Text style={[styles.reviewTitle, { color: c.text }]}>{t('buildSession')}</Text>
          </View>
        </View>
        <View style={{ height: 14 }} />

        <View style={styles.searchRow}>
          <View style={{ flex: 1 }}>
            <SearchField value={query} onChange={setQuery} placeholder={t('searchAllExercises')} />
          </View>
          <View style={{ width: 10 }} />
          {/* Dart's one reset button: clears the picks, then puts them back. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('reset')}
            onPress={() => store.getState().toggleResetPicks()}
            style={[
              styles.squareBtn,
              {
                backgroundColor: picks.length > 0 ? c.emberSoft : c.bgRaised,
                borderColor: picks.length > 0 ? c.ember : c.border,
              },
            ]}
          >
            <Ph
              name="arrowCounterClockwise"
              size={20}
              color={picks.length > 0 ? c.ember : c.textTertiary}
            />
          </Pressable>
          <View style={{ width: 10 }} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('newExercise')}
            onPress={() => setCreating(true)}
            style={[styles.squareBtn, { backgroundColor: c.emberSoft, borderColor: 'transparent' }]}
          >
            <Ph name="plus" size={20} color={c.ember} />
          </Pressable>
        </View>
        <View style={{ height: 12 }} />

        {gearHere.length > 1 ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.gearScroll}>
              <GearChip c={c} label={t('allExercisesShort')} on={curGear == null} onPress={() => setGear(null)} />
              {gearHere.map((e) => (
                <GearChip
                  key={e}
                  c={c}
                  label={equipmentLabel(e, t)}
                  on={curGear === e}
                  onPress={() => setGear(e)}
                />
              ))}
            </ScrollView>
            <View style={{ height: 14 }} />
          </>
        ) : null}

        {!searching && all.length > 0 ? (
          <>
            <Text style={[styles.pickedHint, { color: c.textTertiary }]}>
              {t('pickedHint', { n: all.length })}
            </Text>
            <View style={{ height: 12 }} />
          </>
        ) : null}

        {exercises.length === 0 ? (
          <EmptyReview c={c} t={t} searching={searching} onCreate={() => setCreating(true)} />
        ) : (
          <>
            {seeded.length > 0 ? (
              <>
                <SectionLabel c={c} label={t('suggestedPicks')} />
                {seeded.map(row)}
                {others.length > 0 ? (
                  <>
                    <View style={{ height: 10 }} />
                    <SectionLabel c={c} label={t('moreOptions')} />
                  </>
                ) : null}
              </>
            ) : null}
            {others.map(row)}
          </>
        )}
      </ScrollView>

      {/* Dart _startBar: pinned, and muted until something is picked. */}
      <View style={[styles.startBar, { paddingBottom: insets + 14 }]}>
        <PrimaryButton
          label={picks.length === 0 ? t('pickAnExercise') : t('startCount', { n: picks.length })}
          bg={picks.length === 0 ? c.bgRaised2 : c.ember}
          fg={picks.length === 0 ? c.textTertiary : c.onEmber}
          onPress={() => store.getState().startSession([...picks])}
        />
      </View>

      {preview != null ? (
        <ExercisePreview exercise={preview} suggestions onClose={() => setPreview(null)} />
      ) : null}
      {creating ? (
        <CreateExerciseSheet
          initialName={query}
          onSaved={(id) => {
            store.getState().togglePick(id);
            setQuery('');
          }}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </>
  );
}

function SectionLabel({ c, label }: { c: GymColors; label: string }): React.JSX.Element {
  return <Text style={[styles.sectionLabel, { color: c.textTertiary }]}>{label.toUpperCase()}</Text>;
}

function GearChip({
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
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.gearChip, { backgroundColor: on ? c.ember : c.bgRaised2 }]}
    >
      <Text style={[styles.gearChipText, { color: on ? c.onEmber : c.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

/** Dart _pickRow: a card with the art, the name, and what you did last time. */
function PickRow({
  ex,
  c,
  t,
  locale,
  picked,
  onPress,
  onPreview,
}: {
  ex: Exercise;
  c: GymColors;
  t: TFunction;
  locale: string;
  picked: boolean;
  onPress: () => void;
  onPreview: () => void;
}): React.JSX.Element {
  const data = useStore((s) => s.data);
  const last = data == null ? null : lastSummaryFor(data, ex.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: picked }}
      accessibilityLabel={localizedExerciseName(ex.id, locale, ex.name)}
      onPress={onPress}
      onLongPress={onPreview}
      style={[styles.pickRow, { backgroundColor: c.bgRaised, borderColor: picked ? c.ember : c.border }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={localizedExerciseName(ex.id, locale, ex.name)}
        onPress={onPreview}
        hitSlop={4}
      >
        <ExerciseArt slug={ex.art} size={44} radius={12} />
      </Pressable>
      <View style={{ width: 14 }} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.pickName, { color: c.text }]}>
          {localizedExerciseName(ex.id, locale, ex.name)}
        </Text>
        <View style={{ height: 2 }} />
        <Text numberOfLines={1} style={[styles.pickSub, { color: c.textSecondary }]}>
          {last ?? muscleLabel(ex.primary, t)}
        </Text>
      </View>
      <View style={{ width: 10 }} />
      <View
        style={[
          styles.check,
          { backgroundColor: picked ? c.ember : 'transparent', borderColor: picked ? c.ember : c.textTertiary },
        ]}
      >
        {picked ? <SvgPathIcon paths={Ic.checkBold} size={13} color={c.onEmber} /> : null}
      </View>
    </Pressable>
  );
}

/** Dart _emptyReview: one message for a search, another for an empty focus. */
function EmptyReview({
  c,
  t,
  searching,
  onCreate,
}: {
  c: GymColors;
  t: TFunction;
  searching: boolean;
  onCreate: () => void;
}): React.JSX.Element {
  if (searching) {
    return (
      <View style={{ paddingVertical: 32, paddingHorizontal: 8, alignItems: 'center' }}>
        <Text style={[styles.emptyTitle, { color: c.text }]}>{t('noExercisesMatch')}</Text>
        <View style={{ height: 10 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('createItInstead')}
          onPress={onCreate}
          style={{ paddingHorizontal: 16, paddingVertical: 8 }}
        >
          <Text style={[styles.emptyAction, { color: c.accent }]}>{t('createItInstead')}</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={{ paddingVertical: 40, paddingHorizontal: 8, alignItems: 'center' }}>
      <Text style={[styles.emptyTitle, { color: c.text }]}>{t('nothingForFocus')}</Text>
      <View style={{ height: 4 }} />
      <Text style={[styles.emptyBody, { color: c.textSecondary }]}>{t('goBackPick')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  roundBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  barTitle: { fontSize: 18, fontWeight: '800' },
  kicker: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.5 },
  stepTitle: { fontSize: 28, fontWeight: '800' },
  mapCard: { borderRadius: 24, padding: 14 },
  hint: { fontSize: 12, fontWeight: '500', textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 100 },
  chipText: { fontSize: 12.5, fontWeight: '700' },
  kindCard: { flex: 1, borderRadius: 20, padding: 16 },
  kindIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  kindTitle: { fontSize: 15, fontWeight: '700' },
  kindHint: { fontSize: 12, fontWeight: '500', lineHeight: 15.6 },
  reviewHead: { flexDirection: 'row', alignItems: 'center' },
  reviewTitle: { fontSize: 22, fontWeight: '800' },
  searchRow: { flexDirection: 'row', alignItems: 'center' },
  squareBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearScroll: { flexGrow: 0, flexShrink: 0 },
  gearChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100, marginRight: 8 },
  gearChipText: { fontSize: 12, fontWeight: '700' },
  pickedHint: { fontSize: 12, fontWeight: '500' },
  sectionLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3, marginBottom: 10, marginLeft: 2 },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
  },
  pickName: { fontSize: 14, fontWeight: '600' },
  pickSub: { fontSize: 12, fontWeight: '500' },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 15, fontWeight: '600' },
  emptyBody: { fontSize: 13, fontWeight: '500', textAlign: 'center' },
  emptyAction: { fontSize: 13, fontWeight: '600' },
  startBar: { position: 'absolute', left: 20, right: 20, bottom: 0, paddingTop: 8 },
});
