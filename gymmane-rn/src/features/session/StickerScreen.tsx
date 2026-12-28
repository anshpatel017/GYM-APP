import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Image as SvgImage, Rect } from 'react-native-svg';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useLocale, useT } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';
import { RoundAction } from '../../components/kit';
import { SegToggle } from '../../components/prefs';
import { StickerCard, type StickerData } from '../../components/StickerCard';
import {
  STICKER_BASE,
  clampPos,
  clampScale,
  durationClock,
  stickerSwatches,
  topSetLabel,
  weekTrainedFlags,
  weekTodayIndex,
} from '../../services/sticker';
import { Units } from '../../utils/units';
import { hourMinute, longDate, weekdayInitial } from '../../utils/dates';
import { weekStartDate } from '../../stats/stats';
import { streak as currentStreak } from '../../state/selectors';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { shareCardImage } from '../../platform/shareImage';
import { pickPhoto } from '../../platform/imagePicker';
import { showToast } from '../../state/toast';

/** Dart's layout buttons, in its order. */
const LAYOUT_ICONS = ['rows', 'columns', 'textAa', 'squaresFour', 'listBullets', 'equals'] as const;

/** Dart `_Checker`: a 14px board behind a sticker with no photo. */
const CHECKER_CELL = 14;

/**
 * The sticker editor, ported from lib/screens/sticker_screen.dart: put the
 * workout (or the streak) on a photo, drag it where you want it, and share
 * it.
 *
 * Two things differ from Dart, both deliberate:
 *
 * - **No Save button.** Dart's writes the PNG to the device gallery through
 *   `services/gallery.dart`, which needs `expo-media-library` here — the
 *   settled no-go (PARITY_TASKS F6, the owner's decision on the permission
 *   and APK cost). AwardCelebration drops its save button for the same
 *   reason, so the sticker drops its own rather than offering a button that
 *   cannot work.
 * - **Gestures are PanResponder, not a gesture library.** Dart gets pan,
 *   pinch and rotate from one `onScaleUpdate`; this reads the raw touches and
 *   does the same arithmetic, so no new dependency is needed.
 *
 * The stage is one `<Svg>` so the preview and the export are one drawing.
 * Share goes through the same path as the share card, which is now native
 * (C4: `ViewShotModule` captures the view and opens the chooser). That path
 * has not been seen running on a phone; a failure surfaces as Dart's
 * `shareFailed` toast.
 */
export function StickerScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const finish = useStore((s) => s.lastFinish);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();

  const [photo, setPhoto] = useState<string | null>(null);
  const [streak, setStreak] = useState(false);
  const [showDate, setShowDate] = useState(true);
  const [layout, setLayout] = useState(0);
  const [swatch, setSwatch] = useState(0);
  const [pos, setPos] = useState({ x: 0.5, y: 0.68 });
  const [scale, setScale] = useState(1);
  const [turn, setTurn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState({ width: 0, height: 0 });

  // The capture target is the wrapper View (native); the Svg ref is what the
  // web half rasterises. See shareImage.native.ts.
  const canvas = useRef<View>(null);
  const canvasSvg = useRef<Svg>(null);
  // Gesture baselines. Dart keeps _startScale/_startTurn on the state object;
  // these are refs because a gesture must not re-render to remember them.
  // `live` is the other half of that: the PanResponder below is built once, so
  // its handlers cannot close over this render's stage size, scale or turn --
  // they read the current ones from here.
  const g = useRef({
    focalX: 0,
    focalY: 0,
    dist: 0,
    angle: 0,
    scale: 1,
    turn: 0,
    touches: 0,
    lastTapMs: 0,
  });

  const live = useRef({ width: 0, height: 0, scale: 1, turn: 0 });
  live.current = { width: stage.width, height: stage.height, scale, turn };

  const session = data?.collections.sessions[data.collections.sessions.length - 1] ?? null;

  const card: StickerData | null = useMemo(() => {
    if (data == null || session == null) return null;
    const u = new Units(data.settings);
    const start = weekStartDate(data.settings.weekStartDay);
    const trained = weekTrainedFlags(data.collections.sessions, start);
    return {
      duration: durationClock(session.durationSec),
      volume: u.volumeLabel(session.volume),
      sets: String(session.setCount),
      exerciseCount: session.exercises.length,
      prs: finish?.prs ?? 0,
      dateLine: `${longDate(session.date, locale)} · ${hourMinute(session.date, locale)}`,
      dateOnly: longDate(session.date, locale),
      exercises: session.exercises.map((e) => ({
        name: localizedExerciseName(e.id, locale, e.name),
        best: topSetLabel(e, u),
      })),
      streakDays: currentStreak(data),
      weekTrained: trained,
      weekTrainedCount: trained.filter(Boolean).length,
      todayIndex: weekTodayIndex(start),
      weekInitials: Array.from({ length: 7 }, (_, i) =>
        weekdayInitial(((data.settings.weekStartDay - 1 + i) % 7) + 1, locale),
      ),
    };
  }, [data, session, finish, locale]);

  if (data == null || session == null || card == null) return null;

  const swatches = stickerSwatches(c);
  const color = swatches[Math.min(swatch, swatches.length - 1)] as string;
  const close = (): void => store.getState().popRoute('finish');

  /** Dart `_pick`: the sticker's photo is never stored, only held. */
  const pick = async (source: 'library' | 'camera'): Promise<void> => {
    const uri = await pickPhoto(source, { maxWidth: 2160, maxHeight: 3840, quality: 92 });
    if (uri != null) setPhoto(uri);
  };

  /**
   * Dart `_share`: render the stage and hand the PNG to the OS, toasting
   * `shareFailed` if any step of that fails, with `_busy` so a second tap
   * cannot start a second capture.
   */
  const share = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const ok = await shareCardImage({
        view: canvas.current,
        svg: canvasSvg.current,
        kind: 'sticker',
        width: stage.width,
        height: stage.height,
      });
      if (!ok) {
        showToast({
          title: t('shareFailed'),
          icon: 'warningCircle',
          iconWeight: 'fill',
          accent: 'warn',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  // --------------------------------------------------------------- gestures
  const focalOf = (e: GestureResponderEvent): { x: number; y: number; n: number } => {
    const touches = e.nativeEvent.touches;
    if (touches.length === 0) {
      return { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, n: 1 };
    }
    let x = 0;
    let y = 0;
    for (const touch of touches) {
      x += touch.pageX;
      y += touch.pageY;
    }
    return { x: x / touches.length, y: y / touches.length, n: touches.length };
  };

  const spread = (e: GestureResponderEvent): { dist: number; angle: number } => {
    const touches = e.nativeEvent.touches;
    const a = touches[0];
    const b = touches[1];
    if (a == null || b == null) return { dist: 0, angle: 0 };
    const dx = b.pageX - a.pageX;
    const dy = b.pageY - a.pageY;
    return { dist: Math.hypot(dx, dy), angle: (Math.atan2(dy, dx) * 180) / Math.PI };
  };

  /** Re-baseline when a finger lands or leaves, so nothing jumps. */
  const rebase = (e: GestureResponderEvent): void => {
    const f = focalOf(e);
    const s = spread(e);
    g.current = {
      ...g.current,
      focalX: f.x,
      focalY: f.y,
      touches: f.n,
      dist: s.dist,
      angle: s.angle,
      scale: live.current.scale,
      turn: live.current.turn,
    };
  };

  // The handlers are rebuilt every render, but the responder is not, so it
  // calls through this ref rather than through whichever closure was first.
  const handlers = useRef({ rebase, focal: focalOf, spread });
  handlers.current = { rebase, focal: focalOf, spread };

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => handlers.current.rebase(e),
      onPanResponderMove: (e) => {
        const f = handlers.current.focal(e);
        if (f.n !== g.current.touches) {
          handlers.current.rebase(e);
          return;
        }
        // Dart: the focal point's movement moves the sticker, in stage
        // fractions, clamped to the stage.
        const w = live.current.width > 0 ? live.current.width : 1;
        const h = live.current.height > 0 ? live.current.height : 1;
        setPos((p) => clampPos(p.x + (f.x - g.current.focalX) / w, p.y + (f.y - g.current.focalY) / h));
        g.current.focalX = f.x;
        g.current.focalY = f.y;
        if (f.n > 1) {
          const s = handlers.current.spread(e);
          if (g.current.dist > 0 && s.dist > 0) {
            setScale(clampScale(g.current.scale * (s.dist / g.current.dist)));
            setTurn(g.current.turn + (s.angle - g.current.angle));
          }
        }
      },
      // Dart `onDoubleTap`: put the rotation back to straight.
      onPanResponderRelease: (_e, gesture) => {
        const tapped = Math.abs(gesture.dx) < 6 && Math.abs(gesture.dy) < 6;
        const now = Date.now();
        if (tapped && now - g.current.lastTapMs < 300) {
          setTurn(0);
          g.current.lastTapMs = 0;
        } else if (tapped) {
          g.current.lastTapMs = now;
        }
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  // Dart's checkerboard, sized to the stage once it is laid out.
  const checker: React.JSX.Element[] = [];
  for (let row = 0; row * CHECKER_CELL < stage.height; row++) {
    for (let col = row % 2; col * CHECKER_CELL < stage.width; col += 2) {
      checker.push(
        <Rect
          key={`${row}-${col}`}
          x={col * CHECKER_CELL}
          y={row * CHECKER_CELL}
          width={CHECKER_CELL}
          height={CHECKER_CELL}
          fill={c.bgRaised2}
        />,
      );
    }
  }

  const onStage = (e: LayoutChangeEvent): void => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== stage.width || height !== stage.height) setStage({ width, height });
  };

  // Dart's `unit`: the sticker is authored at 360 wide and scaled to the stage.
  const unit = stage.width > 0 ? stage.width / STICKER_BASE : 1;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <View style={styles.head}>
        {/* Dart uses MaterialLocalizations.closeButtonLabel; the app has no
            string of its own for it, so the Back label stands in. */}
        <RoundAction label={t('back')} onPress={close}>
          <Ph name="x" size={18} color={c.text} />
        </RoundAction>
        <Text style={[styles.hint, { color: c.textTertiary }]} numberOfLines={2}>
          {t('stickerHint')}
        </Text>
      </View>

      <View style={styles.stageWrap}>
        <View
          onLayout={onStage}
          style={[styles.stage, { backgroundColor: c.bgRaised }]}
          {...responder.panHandlers}
        >
          {stage.width > 0 ? (
            <>
              {/* Below the capture, as Dart's checkerboard is below the
                  RepaintBoundary: it marks the transparent area and must not
                  end up in the PNG. */}
              {photo == null ? (
                <Svg
                  style={StyleSheet.absoluteFill}
                  width={stage.width}
                  height={stage.height}
                  pointerEvents="none"
                >
                  {checker}
                </Svg>
              ) : null}
              {/* Absolutely positioned like the board under it: on the web a
                  positioned sibling paints above a static one, so leaving
                  this one in flow puts the checkerboard over the sticker. */}
              <View ref={canvas} collapsable={false} style={StyleSheet.absoluteFill}>
              <Svg
                ref={canvasSvg}
                style={StyleSheet.absoluteFill}
                width={stage.width}
                height={stage.height}
                pointerEvents="none"
              >
                {photo == null ? null : (
                  <SvgImage
                    x={0}
                    y={0}
                    width={stage.width}
                    height={stage.height}
                    href={{ uri: photo }}
                    preserveAspectRatio="xMidYMid slice"
                  />
                )}
                <StickerCard
                  data={card}
                  layout={layout}
                  streak={streak}
                  showDate={showDate}
                  color={color}
                  t={t}
                  x={pos.x * stage.width}
                  y={pos.y * stage.height}
                  scale={scale * unit}
                  turn={turn}
                />
              </Svg>
              </View>
            </>
          ) : null}
        </View>
      </View>

      <ScrollView
        style={{ flexGrow: 0 }}
        contentContainerStyle={[
          styles.controls,
          { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 12 },
        ]}
      >
        <View style={styles.row}>
          <Chip icon="image" label={t('stickerGallery')} on={false} onPress={() => void pick('library')} />
          <Chip icon="camera" label={t('stickerCamera')} on={false} onPress={() => void pick('camera')} />
          <Chip
            icon="checkerboard"
            label={t('stickerNoPhoto')}
            on={photo == null}
            onPress={() => setPhoto(null)}
          />
        </View>

        <View style={[styles.row, { marginTop: 12, alignItems: 'center' }]}>
          <SegToggle
            value={streak ? 'streak' : 'workout'}
            onPick={(k) => setStreak(k === 'streak')}
            options={[
              { key: 'workout', label: t('stickerWorkout') },
              { key: 'streak', label: t('stickerStreak') },
            ]}
          />
          <View style={{ flex: 1 }} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('stickerDate')}
            accessibilityState={{ selected: showDate }}
            onPress={() => setShowDate((v) => !v)}
            style={[
              styles.pill,
              { backgroundColor: showDate ? c.emberSoft : c.bgRaised2 },
            ]}
          >
            <Text style={[styles.pillText, { color: showDate ? c.text : c.textTertiary }]}>
              {t('stickerDate')}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.row, { marginTop: 10, gap: 6 }]}>
          {LAYOUT_ICONS.map((icon, i) => (
            <Pressable
              key={icon}
              accessibilityRole="button"
              accessibilityState={{ selected: layout === i }}
              onPress={() => setLayout(i)}
              style={[
                styles.iconToggle,
                { backgroundColor: layout === i ? c.emberSoft : c.bgRaised2 },
              ]}
            >
              <Ph name={icon} size={17} color={layout === i ? c.text : c.textTertiary} />
            </Pressable>
          ))}
        </View>

        <View style={[styles.row, { marginTop: 12, justifyContent: 'space-between' }]}>
          {swatches.map((hex, i) => (
            <Pressable
              key={hex + String(i)}
              accessibilityRole="button"
              accessibilityLabel={hex}
              accessibilityState={{ selected: swatch === i }}
              onPress={() => setSwatch(i)}
              style={[styles.swatchRing, { borderColor: swatch === i ? c.text : 'transparent' }]}
            >
              <View style={[styles.swatch, { backgroundColor: hex, borderColor: c.border }]} />
            </Pressable>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('share')}
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={() => void share()}
          style={[styles.shareBtn, { backgroundColor: c.ember, opacity: busy ? 0.6 : 1 }]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={c.onEmber} />
          ) : (
            <>
              <Ph name="shareNetwork" size={16} color={c.onEmber} />
              <Text style={[styles.shareText, { color: c.onEmber }]}>{t('share')}</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

/** Dart `_chip`: a 44-high icon-and-label button that fills its share of the row. */
function Chip({
  icon,
  label,
  on,
  onPress,
}: {
  icon: 'image' | 'camera' | 'checkerboard';
  label: string;
  on: boolean;
  onPress: () => void;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: on ? c.emberSoft : c.bgRaised2 }]}
    >
      <Ph name={icon} size={16} color={on ? c.text : c.textSecondary} />
      <Text
        numberOfLines={1}
        style={[styles.chipText, { color: on ? c.text : c.textSecondary }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 16, paddingTop: 8, paddingBottom: 4 },
  hint: { flex: 1, fontSize: 11.5, fontWeight: '500', lineHeight: 15 },
  stageWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingTop: 10, paddingBottom: 12 },
  // Dart: AspectRatio 9/16 inside the available space, clipped at radius 22.
  // Dart: an AspectRatio centred in the space the controls leave. `flex: 1`
  // takes the height and `aspectRatio` derives the width from it, which is
  // the way round that fits a tall 9:16 stage on a phone.
  stage: { flex: 1, aspectRatio: 9 / 16, alignSelf: 'center', maxWidth: '100%', borderRadius: 22, overflow: 'hidden' },
  controls: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 16, paddingTop: 14 },
  row: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, height: 44, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8 },
  chipText: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  pill: { height: 32, borderRadius: 16, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 12, fontWeight: '700' },
  iconToggle: { flex: 1, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  swatchRing: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, padding: 3 },
  swatch: { flex: 1, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
  shareBtn: { height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 },
  shareText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
});
