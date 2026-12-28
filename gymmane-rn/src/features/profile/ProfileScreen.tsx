import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mediaPathFor, readUriBase64 } from '../../platform/mediaStore';
import {
  AVATAR_MAX_HEIGHT,
  AVATAR_MAX_WIDTH,
  AVATAR_QUALITY,
  BANNER_MAX_HEIGHT,
  BANNER_MAX_WIDTH,
  BANNER_QUALITY,
  pickPhoto,
  takeLastPickError,
} from '../../platform/imagePicker';
import { ProfileAvatar, ProfileBanner } from '../../components/ProfileAvatar';
import { RulerSheet, type RulerRequest } from '../../components/RulerSheet';
import { ageRuler, heightRuler, weightRuler } from '../../services/bodyRulers';
import type { GymData } from '../../persistence/gymData';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { Card, LinkRow, Segmented, StepperRow } from '../../components/kit';
import { Units } from '../../utils/units';
import { Measures } from '../../utils/measures';
import { awardCount } from '../../stats/awardState';
import { isDarkPalette, lerpColor } from '../../theme/heat';
import {
  bestMonthThisYear,
  liftedSpanOf,
  sessionsByMonth,
  volumeThisYearKg,
} from '../../stats/stats';
import { sentenceCase } from '../../utils/format';
import { monthInitial, monthName } from '../../utils/dates';
import { useT, useLocale, type TFunction } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';
import { Ic, SvgPathIcon } from '../../icons/Ic';
import { MedalShelf } from '../../components/MedalShelf';
import { RollingText } from '../../components/RollingText';
import { ShareSheet } from '../progress/ShareSheet';
import { ProfileHeader, ProfileStats } from './ProfileHeader';

/**
 * Profile, ported from lib/screens/profile_screen.dart: the banner header,
 * the all-time stat line, then medals, photos and the year card. Dart's own
 * routes to Journal, Tools, Places and About live elsewhere - the first two
 * are Home's folder row, Places and About are inside Settings - so this page
 * carries none of them.
 */
export function ProfileScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  if (data == null) return null;

  if (editing) return <IdentityEditor onDone={() => setEditing(false)} />;

  const medals = awardCount(data);
  const shots = [...data.collections.shots].sort((a, b) => b.date.getTime() - a.date.getTime());

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom }}>
        <ProfileHeader onEdit={() => setEditing(true)} onShare={() => setSharing(true)} />
        <ProfileStats c={c} />

        <View style={{ paddingTop: 24, paddingHorizontal: 20, paddingBottom: 110 }}>
          {/* Dart hides the whole medals block when gamification is off. */}
          {data.settings.gamification ? (
            <>
              <Heading
                c={c}
                title={t('awardsTitle')}
                count={String(medals)}
                onMore={() => store.getState().goAwards()}
              />
              <View style={{ height: 16 }} />
              <MedalShelf size={66} />
              <View style={{ height: 30 }} />
            </>
          ) : null}

          <Heading
            c={c}
            title={t('snapshots')}
            count={shots.length > 0 ? String(shots.length) : undefined}
            onMore={() => store.getState().goMoments()}
            onAdd={shots.length > 0 ? () => store.getState().goMoments() : undefined}
            addLabel={t('snapNow')}
          />
          <View style={{ height: 16 }} />
          <PhotoCards
            c={c}
            count={shots.length}
            files={newestPhotoFiles(data)}
            onPress={() => store.getState().goMoments()}
          />
          <View style={{ height: 30 }} />

          <Heading c={c} title={t('yearTitle')} />
          <View style={{ height: 16 }} />
          <YearCard c={c} locale={locale} />
        </View>
      </ScrollView>

      {sharing ? <ShareSheet onClose={() => setSharing(false)} /> : null}
    </View>
  );
}

/** Dart _heading: the title, an optional count, an add disc and a caret. */
function Heading({
  c,
  title,
  count,
  onMore,
  onAdd,
  addLabel,
}: {
  c: GymColors;
  title: string;
  count?: string;
  onMore?: () => void;
  onAdd?: () => void;
  addLabel?: string;
}): React.JSX.Element {
  const body = (
    <View style={styles.heading}>
      <Text style={[styles.headingText, { color: c.text }]}>{title}</Text>
      {count != null ? (
        <>
          <View style={{ width: 9 }} />
          <Text style={[styles.headingCount, { color: c.textTertiary }]}>{count}</Text>
        </>
      ) : null}
      <View style={{ flex: 1 }} />
      {onAdd != null ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={addLabel ?? ''}
            onPress={onAdd}
            hitSlop={6}
            style={[styles.addDisc, { backgroundColor: c.accentSoft }]}
          >
            <Ph name="plus" weight="bold" size={15} color={c.accent} />
          </Pressable>
          <View style={{ width: 12 }} />
        </>
      ) : null}
      {onMore != null ? <Ph name="caretRight" weight="bold" size={16} color={c.textTertiary} /> : null}
    </View>
  );
  if (onMore == null) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onMore}>
      {body}
    </Pressable>
  );
}

/** Dart _turns: each card in the photo fan is nudged off square. */
const TURNS = [-0.07, 0.05, -0.035, 0.065, -0.05];
const CARD_W = 104;
const CARD_H = 136;

/**
 * The newest photo basenames across the progress shots and the moments list,
 * which is what Dart's fan shows.
 */
function newestPhotoFiles(data: GymData): string[] {
  const shots = [...data.collections.shots]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .flatMap((e) => e.media);
  const moments = [...data.collections.moments]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .map((m) => m.file);
  return [...shots, ...moments].slice(0, 4);
}

/**
 * Dart _photoCards: four overlapping polaroid frames, showing the newest
 * shots. `files` are media-store basenames; a slot with none falls back to the
 * empty frame Dart draws.
 */
function PhotoCards({
  c,
  count,
  files,
  onPress,
}: {
  c: GymColors;
  count: number;
  files: readonly string[];
  onPress: () => void;
}): React.JSX.Element {
  const t = useT();
  const [width, setWidth] = useState(0);
  const step = width <= 0 ? CARD_W * 0.78 : Math.min(CARD_W * 0.78, (width - CARD_W) / 3);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count === 0 ? t('snapNow') : t('photosCard')}
      onPress={onPress}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: CARD_H + 20 }}
    >
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: i * step,
            top: i % 2 === 1 ? 14 : 6,
            width: CARD_W,
            height: CARD_H,
            opacity: 0.55,
            transform: [{ rotate: `${((TURNS[i] ?? 0) * 180) / Math.PI}deg` }],
          }}
        >
          {/* Dart _frame: in the dark theme the mount is bgRaised2 lifted a
              tenth toward white, with a soft drop shadow under it. */}
          <View
            style={[
              styles.frame,
              {
                backgroundColor: isDarkPalette(c) ? lerpColor(c.bgRaised2, '#ffffff', 0.1) : '#ffffff',
                shadowColor: '#000000',
                shadowOpacity: isDarkPalette(c) ? 0.5 : 0.16,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: 4 },
                elevation: 4,
              },
            ]}
          >
            <View style={[styles.frameInner, { backgroundColor: c.bgRaised2 }]}>
              {((): React.JSX.Element => {
                const uri = files[i] == null ? null : mediaPathFor(files[i]!);
                return uri == null ? (
                  <Ph name="image" size={22} color={c.textTertiary} />
                ) : (
                  <Image source={{ uri }} style={styles.frameImg} resizeMode="cover" />
                );
              })()}
            </View>
          </View>
        </View>
      ))}
    </Pressable>
  );
}

/** Dart _year: three figures over a twelve-month bar chart. */
function YearCard({ c, locale }: { c: GymColors; locale: string }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const t = useT();
  if (data == null) return null;

  const sessions = data.collections.sessions;
  const units = new Units(data.settings);
  const months = sessionsByMonth(sessions);
  const peak = months.reduce((m, v) => (v > m ? v : m), 1);
  const thisMonth = new Date().getMonth() + 1;
  const best = bestMonthThisYear(sessions);
  const lifted = liftedSpanOf(volumeThisYearKg(sessions), units);
  const total = months.reduce((a, b) => a + b, 0);
  const trainedMonths = months.filter((n) => n > 0).length;

  return (
    <View style={[styles.yearCard, { backgroundColor: c.bgRaised }]}>
      <View style={{ flexDirection: 'row' }}>
        <YearStat c={c} value={String(total)} unit="" label={t('statWorkouts')} />
        <YearStat c={c} value={lifted[0]} unit={lifted[1]} label={t('statLifted')} />
        <YearStat c={c} value={String(trainedMonths)} unit="/12" label={t('yearMonths')} />
      </View>
      <View style={{ height: 20 }} />
      <View style={styles.yearBars}>
        {months.map((n, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              marginLeft: i === 0 ? 0 : 5,
              height: 6 + 52 * (n / peak),
              borderRadius: 5,
              backgroundColor: i + 1 === thisMonth ? c.ember : n > 0 ? c.textTertiary : c.bgRaised2,
            }}
          />
        ))}
      </View>
      <View style={{ height: 9 }} />
      <View style={{ flexDirection: 'row' }}>
        {months.map((_, i) => (
          <Text
            key={i}
            style={[
              styles.yearMonth,
              { marginLeft: i === 0 ? 0 : 5, color: i + 1 === thisMonth ? c.text : c.textTertiary },
            ]}
          >
            {monthInitial(i + 1, locale)}
          </Text>
        ))}
      </View>
      {best > 0 ? (
        <View style={{ flexDirection: 'row', marginTop: 16 }}>
          <Text style={[styles.yearBest, { color: c.textTertiary }]}>
            {t('yearBestMonth')}
            {' · '}
          </Text>
          <Text style={[styles.yearBestName, { color: c.textSecondary }]}>
            {monthName(best, locale)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Dart _yearStat. */
function YearStat({
  c,
  value,
  unit,
  label,
}: {
  c: GymColors;
  value: string;
  unit: string;
  label: string;
}): React.JSX.Element {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <RollingText value={value} fontSize={26} style={{ ...styles.yearValue, color: c.text }} />
        {unit !== '' ? (
          <Text style={[styles.yearUnit, { color: c.textSecondary }]}>{unit}</Text>
        ) : null}
      </View>
      <View style={{ height: 5 }} />
      <Text numberOfLines={1} style={[styles.yearLabel, { color: c.textTertiary }]}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

function IdentityEditor({ onDone }: { onDone: () => void }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const p = data?.collections.profile;
  const [name, setName] = useState(p?.name ?? '');
  const [handle, setHandle] = useState(p?.handle ?? '');
  const [ruler, setRuler] = useState<RulerRequest | null>(null);
  if (data == null || p == null) return null;

  const upd = store.getState().updateProfile;
  const units = new Units(data.settings);
  const measures = new Measures(data.settings);
  const bodyW = units.weightLabel(p.weightKg);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <View style={styles.editHeader}>
          <Pressable onPress={onDone} hitSlop={10}>
            <SvgPathIcon paths={Ic.chevronLeft} size={16} color={c.text} />
          </Pressable>
          <Pressable onPress={onDone} hitSlop={10}>
            <Text style={[styles.edit, { color: c.accent }]}>{sentenceCase(t('done'))}</Text>
          </Pressable>
        </View>
        <Text style={[styles.title, { color: c.text, marginTop: 8 }]}>{t('editProfile')}</Text>

        <ProfileImages c={c} t={t} />

        <TextInput
          value={name}
          onChangeText={(v) => {
            setName(v);
            upd({ name: v });
          }}
          placeholder="Name"
          placeholderTextColor={c.textTertiary}
          style={[styles.input, { color: c.text, borderBottomColor: c.border }]}
        />
        <TextInput
          value={handle}
          onChangeText={(v) => {
            setHandle(v);
            upd({ handle: v.replace(/\s/g, '') });
          }}
          placeholder="handle"
          autoCapitalize="none"
          placeholderTextColor={c.textTertiary}
          style={[styles.input, { color: c.text, borderBottomColor: c.border, fontSize: 16 }]}
        />

        <View style={{ marginTop: 18 }}>
          <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>SEX</Text>
          <View style={{ marginTop: 8 }}>
            <Segmented
              options={[
                { key: 'male', label: t('male') },
                { key: 'female', label: t('female') },
                { key: 'other', label: t('equipOther') },
              ]}
              value={p.sex}
              onChange={(k) => upd({ sex: k })}
            />
          </View>
        </View>

        {/* Dart opens a wheel for age, height and bodyweight (body_rulers.dart)
            and keeps the stepper only for the weekly goal, which is 1..14. */}
        <Card style={{ marginTop: 18 }}>
          <LinkRow
            label={sentenceCase(t('ageLabel'))}
            value={`${p.age}`}
            onPress={() =>
              setRuler({
                ...ageRuler(p.age),
                title: t('ageLabel'),
                onSave: (v) => upd({ age: ageRuler(p.age).toStored(v) }),
              })
            }
          />
          <LinkRow
            label={sentenceCase(t('heightLabel'))}
            value={measures.heightLabel(p.heightCm)}
            onPress={() => {
              const spec = heightRuler(p.heightCm, measures.isInches);
              setRuler({ ...spec, title: t('heightLabel'), onSave: (v) => upd({ heightCm: spec.toStored(v) }) });
            }}
          />
          <LinkRow
            label={sentenceCase(t('bodyweight'))}
            value={bodyW}
            onPress={() => {
              const spec = weightRuler(
                p.weightKg,
                units.isLb,
                (kg) => units.toDisplayWeight(kg),
                (shown) => units.fromDisplayWeight(shown),
              );
              setRuler({ ...spec, title: t('bodyweight'), onSave: (v) => upd({ weightKg: spec.toStored(v) }) });
            }}
          />
          <StepperRow label={sentenceCase(t('weeklyGoal'))} display={`${p.weeklyGoal}×`} onDec={() => upd({ weeklyGoal: Math.max(1, p.weeklyGoal - 1) })} onInc={() => upd({ weeklyGoal: Math.min(14, p.weeklyGoal + 1) })} />
        </Card>
      </ScrollView>

      {ruler != null ? <RulerSheet request={ruler} onClose={() => setRuler(null)} /> : null}
    </View>
  );
}


/**
 * Dart's _photoPicker and _coverPicker from settings_screen.dart: the avatar
 * with a camera badge on it, then a line that swaps between "Add a photo" and
 * "Remove photo"; below, the cover preview with the same pair.
 *
 * Dart stores both as base64 on the profile rather than in the media store,
 * and caps them first -- 512x512 at quality 80 for the photo, 1600x900 at 82
 * for the cover -- because they go straight into the saved document.
 *
 * Dart's `pickPhotoSource` sheet is two buttons here, as the Photos screen
 * already does it: the sheet would be a third way of asking the same thing.
 */
function ProfileImages({ c, t }: { c: GymColors; t: TFunction }): React.JSX.Element {
  const profile = useStore((s) => s.data?.collections.profile);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState<string | null>(null);
  const photo = profile?.photo ?? '';
  const banner = profile?.banner ?? '';

  const pick = async (
    what: 'photo' | 'banner',
    source: 'camera' | 'library',
  ): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setFailed(null);
    try {
      const uri = await pickPhoto(source, {
        quality: what === 'photo' ? AVATAR_QUALITY : BANNER_QUALITY,
        maxWidth: what === 'photo' ? AVATAR_MAX_WIDTH : BANNER_MAX_WIDTH,
        maxHeight: what === 'photo' ? AVATAR_MAX_HEIGHT : BANNER_MAX_HEIGHT,
      });
      if (uri == null) {
        // Dart swallows a cancelled pick; a real failure has a reason.
        setFailed(takeLastPickError());
        return;
      }
      const b64 = await readUriBase64(uri);
      if (b64 == null) {
        setFailed(takeLastPickError());
        return;
      }
      store.getState().updateProfile(what === 'photo' ? { photo: b64 } : { banner: b64 });
    } finally {
      setBusy(false);
    }
  };

  const clear = (what: 'photo' | 'banner'): void => {
    store.getState().updateProfile(what === 'photo' ? { photo: '' } : { banner: '' });
  };

  const Actions = ({ what, has }: { what: 'photo' | 'banner'; has: boolean }): React.JSX.Element => (
    <View style={styles.imgActions}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('takePhoto')}
        disabled={busy}
        onPress={() => void pick(what, 'camera')}
        hitSlop={8}
        style={{ paddingRight: 14, opacity: busy ? 0.4 : 1 }}
      >
        <Ph name="camera" size={18} color={c.accent} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={what === 'photo' ? t('addPhoto') : t('addCover')}
        disabled={busy}
        onPress={() => void pick(what, 'library')}
        hitSlop={8}
        style={{ paddingRight: 14, opacity: busy ? 0.4 : 1 }}
      >
        <Ph name="image" size={18} color={c.textSecondary} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => (has ? clear(what) : void pick(what, 'library'))}
        hitSlop={8}
      >
        <Text style={[styles.imgAction, { color: c.textSecondary }]}>
          {what === 'photo'
            ? has
              ? t('removePhoto')
              : t('addPhoto')
            : has
              ? t('removeCover')
              : t('addCover')}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <View style={{ marginTop: 18 }}>
      <View style={styles.imgRow}>
        {/* Dart stacks a camera badge on the avatar's lower-right. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('addPhoto')}
          disabled={busy}
          onPress={() => void pick('photo', 'library')}
          style={{ opacity: busy ? 0.4 : 1 }}
        >
          <ProfileAvatar size={72} />
          <View style={[styles.camBadge, { backgroundColor: c.ember, borderColor: c.bgRaised }]}>
            <Ph name="camera" weight="fill" size={12} color={c.onEmber} />
          </View>
        </Pressable>
        <Actions what="photo" has={photo.length > 0} />
      </View>

      <Text style={[styles.fieldLabel, { color: c.textSecondary, marginTop: 18 }]}>
        {t('coverLabel')}
      </Text>
      {/* Dart's cover preview is 96 tall at radius 14. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('addCover')}
        disabled={busy}
        onPress={() => void pick('banner', 'library')}
        style={[styles.cover, { backgroundColor: c.bgRaised2, opacity: busy ? 0.4 : 1 }]}
      >
        <ProfileBanner height={96} />
      </Pressable>
      <View style={{ marginTop: 8 }}>
        <Actions what="banner" has={banner.length > 0} />
      </View>

      {failed != null ? (
        <Text style={[styles.imgAction, { color: c.danger, marginTop: 10 }]} numberOfLines={3}>
          {failed}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  imgRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imgActions: { flexDirection: 'row', alignItems: 'center' },
  imgAction: { fontSize: 12, fontWeight: '600' },
  cover: { height: 96, borderRadius: 14, overflow: 'hidden', marginTop: 10 },
  heading: { flexDirection: 'row', alignItems: 'center' },
  headingText: { fontSize: 21, fontWeight: '700' },
  headingCount: { fontSize: 17, fontWeight: '600' },
  addDisc: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  frame: { flex: 1, padding: 3, borderRadius: 16 },
  frameImg: { width: '100%', height: '100%' },
  frameInner: { flex: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  yearCard: { borderRadius: 22, paddingTop: 18, paddingBottom: 16, paddingHorizontal: 18 },
  yearBars: { flexDirection: 'row', alignItems: 'flex-end', height: 58 },
  yearMonth: { flex: 1, fontSize: 9.5, fontWeight: '600', textAlign: 'center' },
  yearValue: { fontSize: 26, fontWeight: '800' },
  yearUnit: { fontSize: 12.5, fontWeight: '600', marginBottom: 2 },
  yearLabel: { fontSize: 9.5, fontWeight: '600', letterSpacing: 0.9 },
  yearBest: { fontSize: 12, fontWeight: '500' },
  yearBestName: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 28, fontWeight: '800' },
  edit: { fontSize: 15, fontWeight: '700' },
  editHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  input: { fontSize: 22, fontWeight: '800', marginTop: 16, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  fieldLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
});
