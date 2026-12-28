import React, { useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { type GymColors } from '../theme/tokens';
import { useT, type TFunction } from '../i18n/useT';
import { allExercises, kPlacePresetGear, placeExerciseCount } from '../catalog/library';
import { kFilterEquipment } from '../catalog/exercises';
import { equipmentLabel } from '../catalog/labels';
import { Ph, type PhName } from '../icons/Ph';
import { AppBackground } from '../components/AppBackground';
import { RulerSheet, type RulerRequest } from '../components/RulerSheet';
import { ageRuler, heightRuler, weightRuler } from '../services/bodyRulers';
import { Units } from '../utils/units';
import { Measures } from '../utils/measures';

/** Dart kPlacePresets. */
const PRESETS = ['gym', 'home', 'outdoors'] as const;
type Preset = (typeof PRESETS)[number];


const PRESET_ICON: Record<Preset, PhName> = { gym: 'barbell', home: 'house', outdoors: 'tree' };
const PRESET_KEY: Record<Preset, string> = {
  gym: 'placeGym',
  home: 'placeHome',
  outdoors: 'placeOutdoors',
};

const LAST = 5;

/**
 * The six-page setup, ported from lib/screens/onboarding_screen.dart:
 * welcome, name, units, body, goal, places. RN previously showed a title and
 * one line of text here.
 */
export function OnboardingScreen(): React.JSX.Element {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const c = useTheme();
  const t = useT();
  const pager = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const [name, setName] = useState('');
  const [places, setPlaces] = useState<Partial<Record<Preset, string[]>>>({});
  const [ruler, setRuler] = useState<RulerRequest | null>(null);
  const profile = data?.collections.profile;
  const goal = profile?.weeklyGoal ?? 4;
  const units = data == null ? null : new Units(data.settings);
  const measures = data == null ? null : new Measures(data.settings);

  const go = (i: number): void => {
    const next = Math.min(LAST, Math.max(0, i));
    setIndex(next);
    pager.current?.scrollTo({ x: next * width, animated: false });
  };

  const finish = (): void => {
    const typed = name.trim();
    if (typed.length > 0) store.getState().updateProfile({ name: typed });
    let first: string | null = null;
    for (const preset of PRESETS) {
      const gear = places[preset];
      if (gear == null) continue;
      const id = store.getState().addPlace(t(PRESET_KEY[preset]));
      if (id.length === 0) continue;
      // Dart creates the place with its gear in one go; RN toggles each
      // piece on, and addPlace already seeds Bodyweight — toggling that
      // again would switch it back off.
      for (const g of gear) {
        if (g !== 'Bodyweight') store.getState().togglePlaceEquipment(id, g);
      }
      first ??= id;
    }
    if (first != null) store.getState().setActivePlace(first);
    store.getState().completeOnboarding();
  };

  const pages = [
    <Welcome key="w" c={c} t={t} />,
    <Step key="n" c={c} t={t} step={1} title={t('onbNameTitle')} why={t('onbNameWhy')}>
      {/* Dart _nameStep: a userCircle beside the field, the hint from
          onbNameHint, words capitalised, and Done moving to the next step.
          The placeholder used to read `t('displayNameLabel')` -- a key that
          exists in no locale, so the field showed the key itself. */}
      <View style={[styles.group, { backgroundColor: c.bgRaised, flexDirection: 'row', alignItems: 'center' }]}>
        <View style={[styles.rowIcon, { marginLeft: 16 }]}>
          <Ph name="userCircle" size={19} color={c.textSecondary} />
        </View>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t('onbNameHint')}
          placeholderTextColor={c.textTertiary}
          selectionColor={c.accent}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={() => go(2)}
          style={[styles.nameInput, { color: c.text, flex: 1 }]}
        />
      </View>
    </Step>,
    <Step key="u" c={c} t={t} step={2} title={t('onbUnitsTitle')} why={t('autofills')}>
      {/* Dart _unitTile: a 118-tall card with a check in the corner when it
          is the chosen one, the unit large, and a sample of what numbers
          will look like in it. */}
      <View style={styles.unitRow}>
        {(['kg', 'lb'] as const).map((u) => {
          const on = (data?.settings.units ?? 'kg') === u;
          const sample = u === 'kg' ? '60 kg · 175 cm · 5 km' : "135 lb · 5′9″ · 3 mi";
          return (
            <Pressable
              key={u}
              accessibilityRole="button"
              accessibilityLabel={u}
              accessibilityState={{ selected: on }}
              onPress={() => store.getState().setUnits(u)}
              style={[
                styles.unitTile,
                { backgroundColor: c.bgRaised, borderColor: on ? c.ember : 'transparent' },
              ]}
            >
              <View style={styles.unitCheck}>
                {on ? <Ph name="checkCircle" weight="fill" size={18} color={c.ember} /> : null}
              </View>
              <Text style={[styles.unitName, { color: on ? c.ember : c.text }]}>{u}</Text>
              <Text style={[styles.unitSample, { color: c.textTertiary }]}>{sample}</Text>
            </Pressable>
          );
        })}
      </View>
    </Step>,
    <Step key="b" c={c} t={t} step={3} title={t('onbBodyTitle')} why={t('onbBodyWhy')}>
      <View style={[styles.group, { backgroundColor: c.bgRaised }]}>
        <BodyRow
          c={c}
          icon="person"
          label={t('sexLabel')}
          value={data?.collections.profile.sex === 'female' ? t('female') : t('male')}
          onPress={() =>
            store.getState().updateProfile({
              sex: data?.collections.profile.sex === 'female' ? 'male' : 'female',
            })
          }
        />
        <BodyRow
          c={c}
          icon="cake"
          label={t('ageLabel')}
          value={String(profile?.age ?? 28)}
          onPress={() => {
            const spec = ageRuler(profile?.age ?? 28);
            setRuler({
              ...spec,
              title: t('ageLabel'),
              onSave: (v) => store.getState().updateProfile({ age: spec.toStored(v) }),
            });
          }}
        />
        {/* Dart's body step has these two as well; RN had neither. */}
        <BodyRow
          c={c}
          icon="ruler"
          label={t('heightLabel')}
          value={measures == null ? '' : measures.heightLabel(profile?.heightCm ?? 175)}
          onPress={() => {
            if (measures == null) return;
            const spec = heightRuler(profile?.heightCm ?? 175, measures.isInches);
            setRuler({
              ...spec,
              title: t('heightLabel'),
              onSave: (v) => store.getState().updateProfile({ heightCm: spec.toStored(v) }),
            });
          }}
        />
        <BodyRow
          c={c}
          icon="scales"
          label={t('bodyweight')}
          value={units == null ? '' : units.weightLabel(profile?.weightKg ?? 75)}
          onPress={() => {
            if (units == null) return;
            const spec = weightRuler(
              profile?.weightKg ?? 75,
              units.isLb,
              (kg) => units.toDisplayWeight(kg),
              (shown) => units.fromDisplayWeight(shown),
            );
            setRuler({
              ...spec,
              title: t('bodyweight'),
              onSave: (v) => store.getState().updateProfile({ weightKg: spec.toStored(v) }),
            });
          }}
        />
      </View>
    </Step>,
    <Step key="g" c={c} t={t} step={4} title={t('onbGoalTitle')} why={t('onbGoalWhy')}>
      {/* Dart _goalStep: a card with the label, the goal in words, and seven
          circles that FILL UP TO the goal rather than marking just it -- so
          four reads as four sessions, not as the fourth option. */}
      <View style={[styles.goalCard, { backgroundColor: c.bgRaised }]}>
        <Text style={[styles.goalLabel, { color: c.textTertiary }]}>{t('weeklyGoal')}</Text>
        <Text style={[styles.goalWords, { color: c.text }]}>
          {t('perWeek', { n: goal })}
        </Text>
        <View style={styles.goalRow}>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => {
            const filled = n <= goal;
            return (
              <Pressable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={t('perWeek', { n })}
                accessibilityState={{ selected: n === goal }}
                onPress={() => store.getState().updateProfile({ weeklyGoal: n })}
                style={[styles.goalDot, { backgroundColor: filled ? c.ember : c.bgRaised2 }]}
              >
                <Text style={[styles.goalNum, { color: filled ? c.onEmber : c.textTertiary }]}>
                  {n}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Step>,
    <Step key="p" c={c} t={t} step={5} title={t('onbPlaceTitle')} why={t('onbPlaceWhy')}>
      <View style={[styles.group, { backgroundColor: c.bgRaised }]}>
        {PRESETS.map((preset, i) => {
          const on = places[preset] != null;
          const gear = places[preset] ?? kPlacePresetGear[preset] ?? [];
          const n = data == null ? 0 : placeExerciseCount(data, gear);
          return (
            <Pressable
              key={preset}
              accessibilityRole="button"
              accessibilityLabel={t(PRESET_KEY[preset])}
              accessibilityState={{ selected: on }}
              onPress={() =>
                setPlaces((p) => {
                  const next = { ...p };
                  if (next[preset] != null) delete next[preset];
                  else next[preset] = (kPlacePresetGear[preset] ?? []).filter((g) => g !== 'Bodyweight');
                  return next;
                })
              }
              style={[styles.placeRow, i > 0 ? { borderTopWidth: 1, borderTopColor: c.border } : null]}
            >
              <View style={styles.rowIcon}>
                <Ph name={PRESET_ICON[preset]} size={19} color={on ? c.ember : c.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.placeName, { color: on ? c.ember : c.text, fontWeight: on ? '800' : '600' }]}>
                  {t(PRESET_KEY[preset])}
                </Text>
                <Text style={[styles.placeSub, { color: c.textSecondary }]}>{t('exerciseCount', { n })}</Text>
              </View>
              {on ? <Ph name="checkCircle" weight="fill" size={18} color={c.ember} /> : null}
            </Pressable>
          );
        })}
      </View>

      {/* Dart: once a place is picked it asks what kit is there, as a row of
          pills per place. The heading names the place only when more than
          one is picked, since otherwise it is obvious which it means. */}
      {PRESETS.filter((preset) => places[preset] != null).map((preset) => {
        const gear = places[preset] ?? [];
        const many = Object.keys(places).length > 1;
        return (
          <View key={preset} style={{ marginTop: 20 }}>
            <Text style={[styles.gearLabel, { color: c.textTertiary }]}>
              {many ? `${t(PRESET_KEY[preset])} · ${t('onbPlaceGear')}` : t('onbPlaceGear')}
            </Text>
            <View style={styles.gearWrap}>
              {kFilterEquipment
                .filter((e) => e !== 'Bodyweight')
                .map((e) => {
                  const has = gear.includes(e);
                  return (
                    <Pressable
                      key={e}
                      accessibilityRole="button"
                      accessibilityState={{ selected: has }}
                      accessibilityLabel={equipmentLabel(e, t)}
                      onPress={() =>
                        setPlaces((prev) => {
                          const cur = prev[preset] ?? [];
                          return {
                            ...prev,
                            [preset]: has ? cur.filter((g) => g !== e) : [...cur, e],
                          };
                        })
                      }
                      style={[styles.gearPill, { backgroundColor: has ? c.ember : c.bgRaised }]}
                    >
                      <Text style={[styles.gearPillText, { color: has ? c.onEmber : c.textSecondary }]}>
                        {equipmentLabel(e, t)}
                      </Text>
                    </Pressable>
                  );
                })}
            </View>
          </View>
        );
      })}
    </Step>,
  ];

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <AppBackground />
      <View style={{ paddingTop: insets.top }}>
        {/* Dart _topBar: one 3px segment per page, filled up to where you are. */}
        <View style={styles.topBar}>
          <View style={styles.progress}>
            {Array.from({ length: LAST + 1 }, (_, i) => (
              <View
                key={i}
                style={[styles.segment, { backgroundColor: i <= index ? c.text : c.bgRaised2 }]}
              />
            ))}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('skip2')} onPress={finish} hitSlop={8}>
            <Text style={[styles.skip, { color: c.textTertiary }]}>{t('skip2')}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
      >
        {pages.map((page, i) => (
          <View key={i} style={{ width }}>
            {page}
          </View>
        ))}
      </ScrollView>

      {/* Dart _bottomBar: a round back button once you are past the welcome. */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 22 }]}>
        {index > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('back')}
            onPress={() => go(index - 1)}
            style={[styles.back, { backgroundColor: c.bgRaised }]}
          >
            <Ph name="arrowLeft" weight="bold" size={18} color={c.textSecondary} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={index === LAST ? t('welcomeStart') : t('next')}
          onPress={() => (index === LAST ? finish() : go(index + 1))}
          style={[styles.cta, { backgroundColor: c.text }]}
        >
          <Text style={[styles.ctaText, { color: c.bg }]}>
            {index === LAST ? t('welcomeStart') : t('next')}
          </Text>
        </Pressable>
      </View>

      {ruler != null ? <RulerSheet request={ruler} onClose={() => setRuler(null)} /> : null}
    </View>
  );
}

/** Dart _welcome: the runner, the brand, and three promises. */
function Welcome({ c, t }: { c: GymColors; t: TFunction }): React.JSX.Element {
  const promises: Array<[PhName, string, string]> = [
    ['gift', t('freeForever'), t('freeForeverWhy')],
    ['wifiSlash', t('fullyOffline'), t('fullyOfflineWhy')],
    ['export', t('yoursToTake'), t('yoursToTakeWhy')],
  ];
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Image
        source={require('../../assets/img/runner.png')}
        style={styles.welcomeRunner}
        resizeMode="contain"
      />
      <Text style={[styles.kicker, { color: c.textTertiary }]}>{t('welcomeKicker')}</Text>
      <Text style={[styles.brand, { color: c.text }]}>GymMane</Text>
      <Text style={[styles.blurb, { color: c.textSecondary }]}>{t('welcomeBlurb')}</Text>
      <View style={[styles.group, { backgroundColor: c.bgRaised, marginTop: 26 }]}>
        {promises.map(([icon, title, why], i) => (
          <View
            key={title}
            style={[styles.promise, i > 0 ? { borderTopWidth: 1, borderTopColor: c.border } : null]}
          >
            <View style={styles.rowIcon}>
              <Ph name={icon} size={19} color={c.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.promiseTitle, { color: c.text }]}>{title}</Text>
              <Text style={[styles.promiseWhy, { color: c.textSecondary }]}>{why}</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** Dart _step: "STEP n OF 5", a 30px title, the why, then the control. */
function Step({
  c,
  t,
  step,
  title,
  why,
  children,
}: {
  c: GymColors;
  t: TFunction;
  step: number;
  title: string;
  why: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={[styles.kicker, { color: c.textTertiary, paddingLeft: 4 }]}>
        {t('onbStep', { i: step, n: LAST })}
      </Text>
      <Text style={[styles.stepTitle, { color: c.text }]}>{title}</Text>
      <Text style={[styles.stepWhy, { color: c.textSecondary }]}>{why}</Text>
      <View style={{ marginTop: 26 }}>{children}</View>
    </ScrollView>
  );
}

function BodyRow({
  c,
  icon,
  label,
  value,
  onPress,
}: {
  c: GymColors;
  icon: PhName;
  label: string;
  value: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.placeRow}>
      <View style={styles.rowIcon}>
        <Ph name={icon} size={19} color={c.textSecondary} />
      </View>
      <Text style={[styles.placeName, { color: c.text, flex: 1 }]}>{label}</Text>
      <Text style={[styles.bodyValue, { color: c.textSecondary }]}>{value}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 16, paddingTop: 16 },
  progress: { flex: 1, flexDirection: 'row' },
  segment: { flex: 1, height: 3, borderRadius: 3, marginRight: 6 },
  skip: { fontSize: 12.5, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 12 },
  page: { padding: 20, flexGrow: 1, justifyContent: 'center' },
  welcomeRunner: { width: 120, height: 170, alignSelf: 'center', marginBottom: 26, opacity: 0.85 },
  kicker: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3 },
  brand: { fontSize: 40, fontWeight: '800', marginTop: 6 },
  blurb: { fontSize: 13.5, fontWeight: '500', lineHeight: 19.5, marginTop: 10 },
  stepTitle: { fontSize: 30, fontWeight: '800', lineHeight: 33.6, marginTop: 10, paddingHorizontal: 4 },
  stepWhy: { fontSize: 13.5, fontWeight: '500', lineHeight: 19.5, marginTop: 10, paddingHorizontal: 4 },
  group: { borderRadius: 20, overflow: 'hidden' },
  promise: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 14 },
  promiseTitle: { fontSize: 14.5, fontWeight: '700' },
  promiseWhy: { fontSize: 12, fontWeight: '500', lineHeight: 16.8, marginTop: 2 },
  rowIcon: { width: 22, marginRight: 14, alignItems: 'center' },
  nameInput: { fontSize: 16, fontWeight: '600', paddingHorizontal: 18, paddingVertical: 18 },
  unitRow: { flexDirection: 'row', gap: 12 },
  unitTile: {
    flex: 1,
    height: 118,
    borderRadius: 20,
    borderWidth: 1.6,
    paddingTop: 16,
    paddingRight: 14,
    paddingBottom: 16,
    paddingLeft: 18,
    alignItems: 'stretch',
  },
  // Dart _unitTile: height 118, padding 18/16/14/16, radius 20, 1.6 border.
  unitCheck: { height: 18, alignItems: 'flex-end' },
  unitName: { fontSize: 30, fontWeight: '800', marginTop: 'auto' },
  unitSample: { fontSize: 11.5, fontWeight: '600', marginTop: 6 },
  gearLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3, paddingLeft: 4 },
  gearWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  gearPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  gearPillText: { fontSize: 12.5, fontWeight: '700' },
  // Dart: padding 18/20, radius 20, then label, words, and the dot row.
  goalCard: { borderRadius: 20, paddingHorizontal: 18, paddingVertical: 20 },
  goalLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3 },
  goalWords: { fontSize: 22, fontWeight: '800', marginTop: 8 },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  goalDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  goalNum: { fontSize: 13.5, fontWeight: '800' },
  placeRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  placeName: { fontSize: 14.5 },
  placeSub: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  bodyValue: { fontSize: 13.5, fontWeight: '600' },
  bottomBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 8 },
  back: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  cta: { flex: 1, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 14, fontWeight: '800', letterSpacing: 1 },
});
