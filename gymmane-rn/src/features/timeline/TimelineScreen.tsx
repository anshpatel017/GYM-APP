import React, { useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg from 'react-native-svg';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { AskTextSheet, ConfirmSheet, PrimaryButton, ScreenHeader } from '../../components/kit';
import { Units } from '../../utils/units';
import { fmt, daysBetween } from '../../utils/num';
import { useT, useLocale, type TFunction } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';
import { mediaPathFor } from '../../platform/mediaStore';
import { pickPhoto } from '../../platform/imagePicker';
import { kPoses, type ProgressEntry } from '../../models/progressShot';
import { shortDate, shortDateYear } from '../../utils/dates';
import { BODY_VIEW, BodyPaths } from '../../components/BodyMap';
import { heatColor, heatLevelColor, heatLevels, idleMuscle } from '../../theme/heat';
import {
  bodyWindowDays,
  bodyWindows,
  daysUntilPhoto,
  kPhotoIntervals,
  photoDue,
  photoTimeline,
  type BodyWindow,
} from '../../stats/photos';
import {
  comparePair,
  compareDays,
  compareWeightDelta,
  posesWithBoth,
  shotFileFor,
} from '../../stats/compare';

const POSE_KEY: Record<string, string> = { front: 'poseFront', side: 'poseSide', back: 'poseBack' };

/**
 * The timeline, ported from lib/screens/timeline_screen.dart.
 *
 * What was here before was not this screen: it drew a bodyweight spark and a
 * measurements card — neither of which Dart's timeline has, and both of which
 * the Measures screen already covers — plus the hero band. The dated photo
 * rows had been put on the Moments screen instead, and Dart's whole **Muscle
 * map** half, its reminder interval and the way you actually add a progress
 * photo were missing. This is the real one.
 */
export function TimelineScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [posingFor, setPosingFor] = useState<Date | null>(null);
  const [sourceFor, setSourceFor] = useState<{ day: Date; pose: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState<ProgressEntry | null>(null);
  const [removing, setRemoving] = useState<{ entry: ProgressEntry; pose: string } | null>(null);
  if (data == null) return null;

  const body = data.settings.bodyTimeline;
  const entries = photoTimeline(data);
  const start = entries[entries.length - 1] ?? null;
  const windows = body ? bodyWindows(data.collections.sessions, bodyWindowDays(data)) : [];
  const shotCount = entries.reduce((n, e) => n + e.media.length, 0);

  /** Dart `_shoot`: ask the source, pick, then hang it on the day. */
  const shoot = async (day: Date, pose: string, source: 'camera' | 'library'): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const uri = await pickPhoto(source, { maxWidth: 1440, maxHeight: 1920, quality: 88 });
      if (uri != null) await store.getState().attachShot(day, pose, uri);
    } catch {
      // Dart swallows a failed pick and stops.
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 20,
          paddingBottom: 40,
        }}
      >
        <ScreenHeader
          title={t('timeline')}
          subtitle={
            body
              ? t('sessionsLogged', { n: data.collections.sessions.length })
              : t('photoCount', { n: shotCount })
          }
          onBack={() => store.getState().popRoute('progress')}
        />

        {/* Dart _modeToggle: Photos, or the muscle map built from your sets. */}
        <View style={[styles.modes, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
          <ModeTab
            c={c}
            icon="image"
            label={t('timelinePhotos')}
            on={!body}
            onPress={() => store.getState().setBodyTimeline(false)}
          />
          <ModeTab
            c={c}
            icon="person"
            label={t('timelineBody')}
            on={body}
            onPress={() => store.getState().setBodyTimeline(true)}
          />
        </View>

        {body ? (
          windows.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
              <Ph name="person" size={30} color={c.textTertiary} />
              <Text style={[styles.emptyBody, { color: c.textSecondary, marginTop: 16 }]}>
                {t('timelineBodyEmpty')}
              </Text>
            </View>
          ) : (
            <>
              <Text style={[styles.hint, { color: c.textTertiary }]}>{t('timelineBodyHint')}</Text>
              <IntervalPicker data={data} c={c} t={t} body onCustom={() => setAsking(true)} />
              <HeatLegend c={c} t={t} tone={data.settings.heatTone} />
              {windows.map((w, i) => (
                <BodyRow
                  key={w.to.toISOString()}
                  w={w}
                  c={c}
                  t={t}
                  locale={locale}
                  tone={data.settings.heatTone}
                  last={i === windows.length - 1}
                  gap={
                    i === windows.length - 1
                      ? 0
                      : daysBetween((windows[i + 1] as BodyWindow).to, w.to)
                  }
                />
              ))}
            </>
          )
        ) : (
          <>
            {entries.length === 0 ? (
              <EmptyPhotos c={c} t={t} />
            ) : (
              <HeroBand data={data} c={c} t={t} />
            )}
            <IntervalPicker data={data} c={c} t={t} body={false} onCustom={() => setAsking(true)} />
            <View style={{ height: 24 }} />
            {entries.map((e, i) => (
              <EntryRow
                key={e.id}
                entry={e}
                start={start}
                c={c}
                t={t}
                locale={locale}
                units={new Units(data.settings)}
                last={i === entries.length - 1}
                gap={
                  i === entries.length - 1
                    ? 0
                    : daysBetween((entries[i + 1] as ProgressEntry).date, e.date)
                }
                onShoot={(pose) => setSourceFor({ day: e.date, pose })}
                onRemove={(pose) => setRemoving({ entry: e, pose })}
                onDelete={() => setDeleting(e)}
              />
            ))}
          </>
        )}
      </ScrollView>

      {/* Dart's bottom button, photos only. */}
      {body ? null : (
        <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 20, paddingTop: 4 }}>
          <PrimaryButton
            label={t('addTodayPhotos')}
            onPress={() => setPosingFor(new Date())}
            style={{ height: 54 }}
          />
        </View>
      )}

      {/* Dart _poseSheet: which pose this photo is. */}
      <PickSheet
        visible={posingFor != null}
        c={c}
        onClose={() => setPosingFor(null)}
        options={kPoses.map((p) => ({
          key: p,
          icon: 'person' as const,
          label: t('posePhoto', { pose: t(POSE_KEY[p] ?? 'poseFront').toLowerCase() }),
        }))}
        onPick={(pose) => {
          const day = posingFor ?? new Date();
          setPosingFor(null);
          setSourceFor({ day, pose });
        }}
      />

      {/* Dart pickPhotoSource: camera or gallery, before the picker opens. */}
      <PickSheet
        visible={sourceFor != null}
        c={c}
        onClose={() => setSourceFor(null)}
        options={
          Platform.OS === 'web'
            ? [{ key: 'library', icon: 'image' as const, label: t('chooseGallery') }]
            : [
                { key: 'camera', icon: 'camera' as const, label: t('takePhoto') },
                { key: 'library', icon: 'image' as const, label: t('chooseGallery') },
              ]
        }
        onPick={(source) => {
          const target = sourceFor;
          setSourceFor(null);
          if (target != null) void shoot(target.day, target.pose, source as 'camera' | 'library');
        }}
      />

      {/* Dart _askInterval. */}
      <AskTextSheet
        visible={asking}
        title={body ? t('timelineEvery') : t('photoEvery')}
        initial={String(
          data.settings.photoIntervalDays > 0 ? data.settings.photoIntervalDays : 30,
        )}
        onCancel={() => setAsking(false)}
        onSubmit={(text) => {
          setAsking(false);
          const n = Number(text.replace(',', '.'));
          if (Number.isFinite(n)) store.getState().setPhotoInterval(Math.round(n));
        }}
      />

      {/* Dart _confirmDelete: the day and its photos. */}
      <ConfirmSheet
        visible={deleting != null}
        title={t('deleteEntryTitle')}
        body={t('deleteDayBody')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const entry = deleting;
          setDeleting(null);
          if (entry != null) store.getState().deleteShot(entry.id);
        }}
      />

      {/* Dart _confirmRemove: one pose, on a long press. */}
      <ConfirmSheet
        visible={removing != null}
        title={t('delete')}
        body={t('posePhoto', {
          pose: t(POSE_KEY[removing?.pose ?? 'front'] ?? 'poseFront').toLowerCase(),
        })}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const target = removing;
          setRemoving(null);
          if (target != null) store.getState().removeShot(target.entry.id, target.pose);
        }}
      />
    </View>
  );
}

function ModeTab({
  c,
  icon,
  label,
  on,
  onPress,
}: {
  c: GymColors;
  icon: 'image' | 'person';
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
      style={[styles.modeTab, on ? { backgroundColor: c.ember } : null]}
    >
      <Ph name={icon} size={15} color={on ? c.onEmber : c.textSecondary} />
      <Text style={[styles.modeLabel, { color: on ? c.onEmber : c.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Dart `_intervalPicker`: how often to be nudged for a photo (and, on the
 * body side, how wide each window is). "Never" is one of the tabs, and a
 * value that is not one of them shows on the Custom tab instead.
 */
function IntervalPicker({
  data,
  c,
  t,
  body,
  onCustom,
}: {
  data: NonNullable<ReturnType<typeof store.getState>['data']>;
  c: GymColors;
  t: TFunction;
  body: boolean;
  onCustom: () => void;
}): React.JSX.Element {
  const current = data.settings.photoIntervalDays;
  const custom = current > 0 && !(kPhotoIntervals as readonly number[]).includes(current);
  const left = daysUntilPhoto(data);
  const due = photoDue(data);

  const tab = (label: string, on: boolean, onPress: () => void, key: string): React.JSX.Element => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.intervalTab, on ? { backgroundColor: c.ember } : null]}
    >
      <Text numberOfLines={1} style={[styles.intervalLabel, { color: on ? c.onEmber : c.textSecondary }]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={{ marginTop: 20 }}>
      <View style={styles.intervalHead}>
        <Text style={[styles.intervalTitle, { color: c.textTertiary }]}>
          {`${body ? t('timelineEvery') : t('photoEvery')} · ${t('intervalDays').toUpperCase()}`}
        </Text>
        {!body && left != null ? (
          <Text style={[styles.intervalDue, { color: due ? c.accent : c.textTertiary }]}>
            {due ? t('photoDueNow') : t('photoNextIn', { n: left })}
          </Text>
        ) : null}
      </View>
      <View style={[styles.intervalRow, { backgroundColor: c.bgRaised }]}>
        {kPhotoIntervals.map((days) =>
          // Dart hides "Never" on the body side: a window has to have a width.
          body && days <= 0
            ? null
            : tab(
                days <= 0 ? t('photoEveryOff') : String(days),
                current === days,
                () => store.getState().setPhotoInterval(days),
                `i${days}`,
              ),
        )}
        {tab(custom ? String(current) : t('custom'), custom, onCustom, 'custom')}
      </View>
    </View>
  );
}

/** Dart `_heatLegend`: untouched through to full volume. */
function HeatLegend({ c, t, tone }: { c: GymColors; t: TFunction; tone: string }): React.JSX.Element {
  return (
    <View style={styles.legend}>
      <Text style={[styles.legendText, { color: c.textTertiary }]}>{t('heatLow')}</Text>
      {Array.from({ length: heatLevels + 1 }, (_, i) => (
        <View
          key={i}
          style={[styles.legendBar, { backgroundColor: heatLevelColor(c, i, tone) }]}
        />
      ))}
      <Text style={[styles.legendText, { color: c.textTertiary }]}>{t('heatHigh')}</Text>
    </View>
  );
}

/**
 * Dart `_rail`: the accent dot each row hangs from, and the dashed line down
 * to the next one with the days between them written into the gap.
 */
function Rail({ c, last, gap }: { c: GymColors; last: boolean; gap: number }): React.JSX.Element {
  return (
    <View style={styles.rail}>
      <View style={[styles.railDot, { backgroundColor: c.accent, borderColor: c.accentSoft }]} />
      {last ? null : (
        <View style={styles.railLine}>
          <View style={[styles.dash, { borderColor: c.border }]} />
          {gap > 0 ? (
            <Text style={[styles.railGap, { color: c.textTertiary }]}>{`${gap}d`}</Text>
          ) : null}
          <View style={[styles.dash, { borderColor: c.border }]} />
        </View>
      )}
    </View>
  );
}

/** Dart `_entryRow`: a dated row of pose tiles beside the rail. */
function EntryRow({
  entry,
  start,
  c,
  t,
  locale,
  units,
  last,
  gap,
  onShoot,
  onRemove,
  onDelete,
}: {
  entry: ProgressEntry;
  start: ProgressEntry | null;
  c: GymColors;
  t: TFunction;
  locale: string;
  units: Units;
  last: boolean;
  gap: number;
  onShoot: (pose: string) => void;
  onRemove: (pose: string) => void;
  onDelete: () => void;
}): React.JSX.Element {
  // Dart: Day 1 is the oldest entry you have, counting up from there.
  const dayNo = start == null ? 1 : daysBetween(start.date, entry.date) + 1;
  return (
    <View style={styles.row}>
      <Rail c={c} last={last} gap={gap} />
      <View style={{ flex: 1, paddingBottom: last ? 0 : 22 }}>
        <View style={styles.rowHead}>
          <Text style={[styles.rowDate, { color: c.text }]}>{shortDateYear(entry.date, locale)}</Text>
          <Text style={[styles.rowDay, { color: c.textTertiary }]}>{t('dayNumber', { n: dayNo })}</Text>
          <View style={{ flex: 1 }} />
          {entry.weightKg != null ? (
            <Text style={[styles.rowWeight, { color: c.textSecondary }]}>
              {units.weightLabel(entry.weightKg)}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('delete')}
            onPress={onDelete}
            hitSlop={8}
            style={{ paddingLeft: 10, paddingVertical: 4 }}
          >
            <Ph name="trash" size={15} color={c.textTertiary} />
          </Pressable>
        </View>
        <View style={styles.poses}>
          {kPoses.map((pose) => (
            <PoseTile
              key={pose}
              c={c}
              t={t}
              file={entry.shot(pose)}
              pose={pose}
              onPress={() => onShoot(pose)}
              onLongPress={() => onRemove(pose)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

/** Dart `_poseTile`: the shot, or a plus and the pose name. */
function PoseTile({
  c,
  t,
  file,
  pose,
  onPress,
  onLongPress,
}: {
  c: GymColors;
  t: TFunction;
  file: string | null;
  pose: string;
  onPress: () => void;
  onLongPress: () => void;
}): React.JSX.Element {
  const uri = file == null ? null : mediaPathFor(file);
  const [failed, setFailed] = useState(false);
  const name = t(POSE_KEY[pose] ?? 'poseFront');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      onLongPress={file == null ? undefined : onLongPress}
      style={[styles.pose, { backgroundColor: c.bgRaised2, borderColor: c.border }]}
    >
      {uri == null || failed ? (
        <View style={{ alignItems: 'center' }}>
          <Ph name={file == null ? 'plus' : 'imageSquare'} size={16} color={c.textTertiary} />
          <Text style={[styles.poseName, { color: c.textTertiary }]}>{name}</Text>
        </View>
      ) : (
        <>
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setFailed(true)}
          />
          <View style={styles.poseCaption}>
            <Text style={styles.poseCaptionText}>{name}</Text>
          </View>
        </>
      )}
    </Pressable>
  );
}

/** Dart `_bodyRow`: the window, its session count, and the body shaded by it. */
function BodyRow({
  w,
  c,
  t,
  locale,
  tone,
  last,
  gap,
}: {
  w: BodyWindow;
  c: GymColors;
  t: TFunction;
  locale: string;
  tone: string;
  last: boolean;
  gap: number;
}): React.JSX.Element {
  const idle = idleMuscle(c);
  return (
    <View style={styles.row}>
      <Rail c={c} last={last} gap={gap} />
      <View style={{ flex: 1, paddingBottom: last ? 0 : 22 }}>
        <View style={styles.rowHead}>
          <Text style={[styles.rowDate, { color: c.text }]}>
            {t('timelineWindow', { from: shortDate(w.from, locale), to: shortDate(w.to, locale) })}
          </Text>
          <View style={{ flex: 1 }} />
          <Text style={[styles.rowDay, { color: c.textTertiary }]}>
            {t('sessionCount', { n: w.sessions })}
          </Text>
        </View>
        <View style={[styles.bodyCard, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
          <Svg width="100%" height={210} viewBox={`0 0 ${BODY_VIEW.width} ${BODY_VIEW.height}`}>
            <BodyPaths
              baseFill={c.bgRaised2}
              fillFor={(id) => {
                const v = w.heat[id] ?? 0;
                return v <= 0 ? idle : heatColor(c, v, tone);
              }}
            />
          </Svg>
        </View>
      </View>
    </View>
  );
}

/** Dart `_empty`: three ghost tiles over the two lines. */
function EmptyPhotos({ c, t }: { c: GymColors; t: TFunction }): React.JSX.Element {
  return (
    <View style={[styles.emptyCard, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
      <View style={styles.ghostRow}>
        {kPoses.map((p) => (
          <View key={p} style={[styles.ghost, { backgroundColor: c.bgRaised2, borderColor: c.border }]}>
            <Ph name="person" size={24} color={c.textTertiary} />
          </View>
        ))}
      </View>
      <Text style={[styles.emptyTitle, { color: c.text }]}>{t('timelineEmptyTitle')}</Text>
      <Text style={[styles.emptyBody, { color: c.textSecondary }]}>{t('timelineHint')}</Text>
    </View>
  );
}

/** A sheet of one-tap options — Dart's pose sheet and photo-source sheet. */
function PickSheet({
  visible,
  c,
  options,
  onPick,
  onClose,
}: {
  visible: boolean;
  c: GymColors;
  options: readonly { key: string; icon: 'person' | 'camera' | 'image'; label: string }[];
  onPick: (key: string) => void;
  onClose: () => void;
}): React.JSX.Element | null {
  const insets = useSafeAreaInsets();
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 18 }} />
        {options.map((o) => (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            onPress={() => onPick(o.key)}
            style={[styles.option, { backgroundColor: c.bgRaised2 }]}
          >
            <Ph name={o.icon} size={20} color={c.textSecondary} />
            <Text style={[styles.optionLabel, { color: c.text }]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

/**
 * Dart _heroBand: the two most recent shots of a pose side by side, how far
 * apart they are and the bodyweight change, tappable through to Compare.
 *
 * With one entry it shows that shot beside the "shoot it twice" line. The
 * card is only tappable when a pose was shot on both days — Dart passes a
 * null onTap and hides the Compare pill otherwise.
 */
function HeroBand({
  data,
  c,
  t,
}: {
  data: NonNullable<ReturnType<typeof store.getState>['data']>;
  c: GymColors;
  t: TFunction;
}): React.JSX.Element | null {
  const shots = data.collections.shots;
  if (shots.length === 0) return null;

  const units = new Units(data.settings);
  const pair = comparePair(shots, null, null);

  if (pair == null) {
    const only = [...shots].sort((a, b) => b.date.getTime() - a.date.getTime())[0] as ProgressEntry;
    return (
      <View style={[styles.hero, { backgroundColor: c.bgRaised, borderColor: c.border, padding: 18 }]}>
        <View style={styles.heroRow}>
          <Thumb c={c} file={only.media[0] ?? null} width={62} height={82} />
          <View style={{ width: 16 }} />
          <Text style={[styles.heroNeedTwo, { color: c.textSecondary, flex: 1 }]}>
            {t('compareNeedTwo')}
          </Text>
        </View>
      </View>
    );
  }

  const poses = posesWithBoth(pair);
  const pose = poses.length === 0 ? null : (poses[0] as string);
  const delta = compareWeightDelta(pair, (kg) => units.toDisplayWeight(kg));
  const open = (): void => store.getState().goCompare();

  return (
    <Pressable
      accessibilityRole={pose == null ? undefined : 'button'}
      accessibilityLabel={pose == null ? undefined : t('compare')}
      disabled={pose == null}
      onPress={open}
      style={[styles.hero, { backgroundColor: c.bgRaised, borderColor: c.border, padding: 16 }]}
    >
      <View style={styles.heroRow}>
        <View style={{ flex: 1 }}>
          <Thumb c={c} file={shotFileFor(pair.from, pose)} height={150} />
        </View>
        <View style={{ paddingHorizontal: 10 }}>
          <Ph name="arrowRight" weight="bold" size={16} color={c.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Thumb c={c} file={shotFileFor(pair.to, pose)} height={150} />
        </View>
      </View>

      <View style={[styles.heroRow, { marginTop: 14 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heroDays, { color: c.text }]}>
            {t('daysApart', { n: compareDays(pair) })}
          </Text>
          {delta != null ? (
            <Text style={[styles.heroDelta, { color: delta === 0 ? c.textSecondary : c.accent }]}>
              {delta > 0 ? '+' : ''}
              {fmt(delta)} {units.units}
            </Text>
          ) : null}
        </View>
        {pose != null ? (
          <View style={[styles.heroPill, { backgroundColor: c.ember }]}>
            <Text style={[styles.heroPillText, { color: c.onEmber }]}>{t('compare')}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Dart _thumb: the shot in a rounded frame, the placeholder when it is missing. */
function Thumb({
  c,
  file,
  width,
  height,
}: {
  c: GymColors;
  file: string | null;
  width?: number;
  height: number;
}): React.JSX.Element {
  const uri = file == null ? null : mediaPathFor(file);
  const [failed, setFailed] = useState(false);
  return (
    <View
      style={[
        styles.thumb,
        { backgroundColor: c.bgRaised2, borderColor: c.border, height },
        width == null ? { alignSelf: 'stretch' } : { width },
      ]}
    >
      {uri == null || failed ? (
        <Ph name="image" size={18} color={c.textTertiary} />
      ) : (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  modes: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 100,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 16,
  },
  modeTab: {
    flex: 1,
    height: 40,
    borderRadius: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  modeLabel: { fontSize: 13, fontWeight: '600' },
  hint: { fontSize: 12.5, fontWeight: '500', lineHeight: 17.5, marginTop: 18 },
  intervalHead: { flexDirection: 'row', alignItems: 'center' },
  intervalTitle: { flex: 1, fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3 },
  intervalDue: { fontSize: 12, fontWeight: '600' },
  intervalRow: { flexDirection: 'row', padding: 4, borderRadius: 100, marginTop: 10 },
  intervalTab: {
    flex: 1,
    height: 36,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  intervalLabel: { fontSize: 13, fontWeight: '600' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 18, marginBottom: 22 },
  legendText: { fontSize: 10.5, marginHorizontal: 5 },
  legendBar: { flex: 1, height: 6, borderRadius: 2 },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  rail: { width: 34, alignItems: 'center' },
  railDot: { width: 11, height: 11, borderRadius: 6, borderWidth: 3, marginTop: 5 },
  railLine: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  dash: { flex: 1, width: 0, borderLeftWidth: 2.2, borderStyle: 'dashed' },
  railGap: { fontSize: 9.5, fontWeight: '700', paddingVertical: 4 },
  rowHead: { flexDirection: 'row', alignItems: 'center' },
  rowDate: { fontSize: 14, fontWeight: '700' },
  rowDay: { fontSize: 11.5, fontWeight: '600', marginLeft: 10 },
  rowWeight: { fontSize: 12.5, fontWeight: '600' },
  poses: { flexDirection: 'row', gap: 10, marginTop: 10 },
  pose: {
    flex: 1,
    aspectRatio: 0.78,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  poseName: { fontSize: 10.5, fontWeight: '600', marginTop: 6 },
  poseCaption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  poseCaptionText: { fontSize: 10, fontWeight: '600', color: '#FFFFFF', textAlign: 'center' },
  bodyCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    marginTop: 10,
    alignItems: 'center',
  },
  emptyCard: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingVertical: 26,
    marginTop: 18,
    alignItems: 'center',
  },
  ghostRow: { flexDirection: 'row', gap: 10 },
  ghost: {
    width: 56,
    height: 72,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center', marginTop: 20 },
  emptyBody: { fontSize: 13, lineHeight: 19.5, textAlign: 'center', marginTop: 8 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
  },
  optionLabel: { flex: 1, fontSize: 14, fontWeight: '600' },
  hero: { marginTop: 18, borderRadius: 22, borderWidth: 1 },
  heroRow: { flexDirection: 'row', alignItems: 'center' },
  heroNeedTwo: { fontSize: 13, lineHeight: 19.5 },
  heroDays: { fontSize: 15, fontWeight: '700' },
  heroDelta: { marginTop: 2, fontSize: 12.5, fontWeight: '600' },
  heroPill: { height: 32, paddingHorizontal: 14, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  heroPillText: { fontSize: 12, fontWeight: '700' },
  thumb: { borderRadius: 14, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
