import React, { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { Card, ConfirmSheet, RoundAction, ScreenHeader } from '../../components/kit';
import { mediaPathFor } from '../../platform/mediaStore';
import { pickPhoto, pickPhotos, takeLastPickError } from '../../platform/imagePicker';
import { useT, useLocale, type TFunction } from '../../i18n/useT';
import { fullDate, monthName, shortDate } from '../../utils/dates';
import { daysBetween } from '../../utils/num';
import { titleCase } from '../../utils/format';
import type { Moment } from '../../models/moment';
import { Ph } from '../../icons/Ph';

/**
 * Your photos, ported from lib/screens/moments_screen.dart.
 *
 * It used to carry Dart's *timeline* rows as well — the dated entry cards with
 * their pose tiles — because the Timeline screen had no photos in it. Those
 * belong to `timeline_screen.dart` and now live there, which is what Dart
 * does; this screen is the flat photo grid and nothing else.
 */
export function MomentsScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  // `momentsNewest()` builds a new array every call, so selecting it directly
  // hands React a new snapshot on every render and the screen loops. Select
  // the collection, sort it here.
  const all = useStore((s) => s.data?.collections.moments);
  const moments = useMemo(
    () => [...(all ?? [])].sort((a, b) => b.date.getTime() - a.date.getTime()),
    [all],
  );
  const picks = useStore((s) => s.momentPicks);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [grouped, setGrouped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Moment | null>(null);
  if (data == null) return null;

  /** Dart `_add`: the gallery adds every chosen shot, the camera adds one. */
  const add = async (source: 'camera' | 'library'): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      if (source === 'library') {
        for (const uri of await pickPhotos()) await store.getState().addMoment(uri);
        return;
      }
      const uri = await pickPhoto('camera');
      if (uri != null) await store.getState().addMoment(uri);
    } catch {
      // Dart swallows a failed pick and stops.
    } finally {
      setFailed(takeLastPickError());
      setBusy(false);
    }
  };

  // Dart `_press` / `_hold`: a tap opens the photo, unless a selection is
  // running, in which case it adds to it; a long press always selects.
  const press = (m: Moment): void => {
    if (picks.length === 0) {
      setViewing(m);
      return;
    }
    store.getState().toggleMomentPick(m.file);
  };
  const hold = (m: Moment): void => store.getState().toggleMomentPick(m.file);

  const header =
    picks.length > 0 ? (
      <View style={styles.actions}>
        <RoundAction label={t('delete')} onPress={() => setConfirm(true)}>
          <Ph name="trash" size={17} color={c.danger} />
        </RoundAction>
        <RoundAction label={t('cancel')} onPress={() => store.getState().clearMomentPicks()}>
          <Ph name="x" size={17} color={c.text} />
        </RoundAction>
      </View>
    ) : (
      <View style={styles.actions}>
        {/* Dart's own toggle between the plain grid and the one cut into
            Today / This week / month buckets. */}
        <RoundAction label={t('photosCard')} onPress={() => setGrouped((v) => !v)}>
          <Ph name={grouped ? 'squaresFour' : 'rows'} size={17} color={c.text} />
        </RoundAction>
        {Platform.OS === 'web' ? null : (
          <RoundAction label={t('snapNow')} onPress={() => void add('camera')}>
            <Ph name="camera" size={17} color={c.text} />
          </RoundAction>
        )}
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 20,
          paddingBottom: 140,
        }}
      >
        <ScreenHeader
          title={t('photosCard')}
          subtitle={
            picks.length > 0
              ? t('photosSelected', { n: picks.length })
              : moments.length === 0
                ? undefined
                : t('momentCount', { n: moments.length })
          }
          onBack={() => store.getState().popRoute('settings')}
          right={header}
        />

        {/* An RN-only note: there is no camera on the web build. */}
        {Platform.OS === 'web' ? (
          <Card style={{ paddingVertical: 14, marginTop: 10 }}>
            <Text style={[styles.note, { color: c.textSecondary }]}>
              Progress photos are taken with your phone&apos;s camera or gallery on Android and
              iOS. The web build keeps your photos and their dates, but can&apos;t capture new
              ones.
            </Text>
          </Card>
        ) : null}

        {failed != null ? (
          <Text style={[styles.failed, { color: c.danger }]} numberOfLines={4}>
            {failed}
          </Text>
        ) : null}

        {moments.length === 0 ? (
          <Empty c={c} t={t} onAdd={() => void add('camera')} />
        ) : grouped ? (
          <Grouped
            moments={moments}
            c={c}
            t={t}
            locale={locale}
            picks={picks}
            onPress={press}
            onHold={hold}
          />
        ) : (
          <Grid
            moments={moments}
            c={c}
            locale={locale}
            picks={picks}
            onPress={press}
            onHold={hold}
          />
        )}
      </ScrollView>

      {/* Dart _PhotoView: the photo alone on a dimmed screen, its date under
          it, tap anywhere to close. */}
      <Modal visible={viewing != null} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <Pressable style={[styles.viewer, { backgroundColor: c.pageBg }]} onPress={() => setViewing(null)}>
          {viewing == null ? null : (
            <>
              <Image
                source={{ uri: mediaPathFor(viewing.file) ?? '' }}
                style={styles.viewerImg}
                resizeMode="contain"
              />
              <Text style={[styles.viewerDate, { color: c.textSecondary }]}>
                {fullDate(viewing.date, locale)}
              </Text>
            </>
          )}
        </Pressable>
      </Modal>

      {/* Dart _removePicked: one or many, and they go for good. */}
      <ConfirmSheet
        visible={confirm}
        title={
          picks.length === 1
            ? t('deletePhotoTitle')
            : t('deletePhotosTitle', { n: picks.length })
        }
        body={t('deletePhotoBody')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onConfirm={() => {
          setConfirm(false);
          store.getState().deleteMoments([...picks]);
        }}
        onCancel={() => setConfirm(false)}
      />
    </View>
  );
}

/** Dart `_plainGrid`: three to a row at 0.74, newest first. */
function Grid({
  moments,
  c,
  locale,
  picks,
  onPress,
  onHold,
  square = false,
}: {
  moments: readonly Moment[];
  c: GymColors;
  locale: string;
  picks: readonly string[];
  onPress: (m: Moment) => void;
  onHold: (m: Moment) => void;
  /** Dart's grouped view drops the aspect ratio and the date caption. */
  square?: boolean;
}): React.JSX.Element {
  return (
    <View style={styles.grid}>
      {moments.map((m) => {
        const uri = mediaPathFor(m.file);
        const on = picks.includes(m.file);
        return (
          <Pressable
            key={m.file}
            accessibilityRole="button"
            accessibilityLabel={shortDate(m.date, locale)}
            accessibilityState={{ selected: on }}
            onPress={() => onPress(m)}
            onLongPress={() => onHold(m)}
            style={[
              styles.tile,
              square ? styles.square : styles.portrait,
              { backgroundColor: c.bgRaised2, transform: [{ scale: on ? 0.9 : 1 }] },
            ]}
          >
            {uri == null ? (
              <Ph name="image" size={20} color={c.textTertiary} />
            ) : (
              <Image source={{ uri }} style={styles.img} resizeMode="cover" />
            )}
            {square ? null : (
              <View style={styles.caption}>
                <Text style={styles.captionText}>{shortDate(m.date, locale)}</Text>
              </View>
            )}
            {/* Dart `_picked`: the check only appears once a selection is on. */}
            {picks.length === 0 ? null : (
              <View
                style={[
                  styles.check,
                  { backgroundColor: on ? c.accent : 'rgba(0,0,0,0.3)' },
                ]}
              >
                {on ? <Ph name="check" weight="bold" size={12} color="#000000" /> : null}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Dart `_bucket`: Today, This week, the month, or the month and year. */
function bucketOf(d: Date, t: TFunction, locale: string, now = new Date()): string {
  const days = daysBetween(d, now);
  if (days <= 0) return titleCase(t('today'));
  if (days < 7) return titleCase(t('thisWeek'));
  const name = monthName(d.getMonth() + 1, locale);
  return d.getFullYear() === now.getFullYear() ? name : `${name} ${d.getFullYear()}`;
}

/** Dart `_byDate`: the same photos under their bucket headings. */
function Grouped({
  moments,
  c,
  t,
  locale,
  picks,
  onPress,
  onHold,
}: {
  moments: readonly Moment[];
  c: GymColors;
  t: TFunction;
  locale: string;
  picks: readonly string[];
  onPress: (m: Moment) => void;
  onHold: (m: Moment) => void;
}): React.JSX.Element {
  const groups = new Map<string, Moment[]>();
  for (const m of moments) {
    const key = bucketOf(m.date, t, locale);
    const list = groups.get(key);
    if (list == null) groups.set(key, [m]);
    else list.push(m);
  }
  return (
    <>
      {[...groups.entries()].map(([label, list]) => (
        <View key={label} style={{ marginBottom: 24 }}>
          <Text style={[styles.bucket, { color: c.text }]}>{label}</Text>
          <Grid
            moments={list}
            c={c}
            locale={locale}
            picks={picks}
            onPress={onPress}
            onHold={onHold}
            square
          />
        </View>
      ))}
    </>
  );
}

/** Dart `_empty`: the camera, the two lines, and a way to start. */
function Empty({
  c,
  t,
  onAdd,
}: {
  c: GymColors;
  t: TFunction;
  onAdd: () => void;
}): React.JSX.Element {
  return (
    <View style={styles.emptyBox}>
      <Ph name="camera" size={34} color={c.textTertiary} />
      <Text style={[styles.emptyTitle, { color: c.text }]}>{t('momentsEmptyTitle')}</Text>
      <Text style={[styles.emptyBody, { color: c.textTertiary }]}>{t('momentsEmptyHint')}</Text>
      {Platform.OS === 'web' ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('snapNow')}
          onPress={onAdd}
          style={[styles.ghost, { borderColor: c.border }]}
        >
          <Ph name="camera" size={16} color={c.text} />
          <Text style={[styles.ghostText, { color: c.text }]}>{t('snapNow')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  note: { fontSize: 13, lineHeight: 19 },
  failed: { fontSize: 13, lineHeight: 19, marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  tile: { width: '31.5%', borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  portrait: { aspectRatio: 0.74 },
  square: { aspectRatio: 1, borderRadius: 20 },
  img: { width: '100%', height: '100%' },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 5,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  captionText: { fontSize: 10.5, fontWeight: '600', color: '#FFFFFF', textAlign: 'center' },
  check: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.6,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bucket: { fontSize: 16, fontWeight: '700', marginTop: 6, marginBottom: 2 },
  emptyBox: { alignItems: 'center', marginTop: 60, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 14 },
  emptyBody: { fontSize: 12.5, fontWeight: '500', lineHeight: 18, textAlign: 'center', marginTop: 6 },
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 50,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    marginTop: 18,
  },
  ghostText: { fontSize: 14, fontWeight: '700' },
  viewer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingTop: 86, paddingBottom: 36 },
  viewerImg: { width: '100%', height: '82%', borderRadius: 22 },
  viewerDate: { fontSize: 13, fontWeight: '600', marginTop: 18 },
});
