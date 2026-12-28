import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { Ph } from '../icons/Ph';
import { type PhName } from '../icons/Ph';
import { store } from '../state/useStore';
import { useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT, type TFunction } from '../i18n/useT';
import { routineOn } from '../state/routineLogic';
import { sessionIsParked } from './ParkedPill';

interface Tab {
  route: string;
  labelKey: string;
  /** Phosphor glyph, regular when idle and fill when selected (as in app_shell.dart). */
  icon: PhName;
  upper?: boolean;
  go: () => void;
}

const TABS: Tab[] = [
  { route: 'home', labelKey: 'home', icon: 'house', go: () => store.getState().goHome() },
  { route: 'progress', labelKey: 'progress', icon: 'chartLineUp', go: () => store.getState().goProgress() },
  { route: 'exercises', labelKey: 'exercises', icon: 'barbell', go: () => store.getState().goExercises() },
  { route: 'settings', labelKey: 'profile', icon: 'userCircle', upper: true, go: () => store.getState().goSettings() },
];

/** True when the palette is dark (used for the pill alpha, as the Flutter nav does). */
function isDarkHex(hex: string): boolean {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return true;
  const [r, g, b] = [1, 2, 3].map((i) => parseInt(m[i] as string, 16));
  return 0.299 * (r as number) + 0.587 * (g as number) + 0.114 * (b as number) < 128;
}
function withAlpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return hex;
  return `rgba(${parseInt(m[1] as string, 16)}, ${parseInt(m[2] as string, 16)}, ${parseInt(m[3] as string, 16)}, ${a})`;
}

interface Slot {
  x: number;
  w: number;
}

/**
 * Floating bottom navigation, ported from _NavBar in lib/app/app_shell.dart:
 * a glass surface (blur 16, radius 28) with a drop shadow, and the "liquid pill"
 * that slides behind the selected tab. Four tabs + the central start FAB.
 */
export function NavBar(): React.JSX.Element {
  const route = useStore((s) => s.route);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();

  const [slots, setSlots] = useState<Record<number, Slot>>({});
  const activeIdx = Math.max(
    0,
    TABS.findIndex((tb) => tb.route === route),
  );

  const pillX = useRef(new Animated.Value(0)).current;
  const pillW = useRef(new Animated.Value(0)).current;
  const seeded = useRef(false);

  useEffect(() => {
    const s = slots[activeIdx];
    if (s == null) return;
    if (!seeded.current) {
      // first measure: place it without animating
      pillX.setValue(s.x);
      pillW.setValue(s.w);
      seeded.current = true;
      return;
    }
    Animated.parallel([
      Animated.spring(pillX, { toValue: s.x, useNativeDriver: false, friction: 11, tension: 90 }),
      Animated.spring(pillW, { toValue: s.w, useNativeDriver: false, friction: 11, tension: 90 }),
    ]).start();
  }, [activeIdx, slots, pillX, pillW]);

  const measure = (i: number) => (e: { nativeEvent: { layout: { x: number; width: number } } }): void => {
    const { x, width } = e.nativeEvent.layout;
    setSlots((prev) =>
      prev[i]?.x === x && prev[i]?.w === width ? prev : { ...prev, [i]: { x, w: width } },
    );
  };

  // Glass: translucent surface + backdrop blur (web); the colour already carries alpha.
  const glass = {
    backgroundColor: c.navBg,
    borderColor: c.border,
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
  } as unknown as ViewStyle;

  const pillColor = withAlpha(c.text, isDarkHex(c.bg) ? 0.1 : 0.07);

  // Dart _play(): resume a parked workout, else start today's routine, else
  // open the start sheet.
  const onPlay = (): void => {
    const g = store.getState();
    if (sessionIsParked()) {
      g.setRoute('session');
      return;
    }
    const data = g.data;
    const planned = data == null ? null : routineOn(data, new Date());
    if (planned != null && planned.exerciseIds.length > 0) {
      g.startRoutineSession(planned.id);
      return;
    }
    store.getState().openStartSheet();
  };

  return (
    <View style={[styles.wrap, { bottom: 18 + insets.bottom }]} pointerEvents="box-none">
      {/* Dart app_shell.dart wraps the bar in Directionality(ltr): the tab
          order and the centre FAB stay put even in Arabic. */}
      <View style={[styles.bar, glass, { direction: 'ltr' } as unknown as ViewStyle]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.pill, { backgroundColor: pillColor, left: pillX, width: pillW }]}
        />
        {TABS.slice(0, 2).map((tab, i) => (
          <TabItem key={tab.route} tab={tab} active={activeIdx === i} t={t} onLayout={measure(i)} />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('startTitle')}
          onPress={onPlay}
          onLongPress={() => store.getState().openStartSheet()}
          style={[styles.fab, { shadowColor: c.accent }]}
        >
          {/* accent → brass diagonal gradient, as in _fab() */}
          <Svg width={54} height={54} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="gm-fab" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={c.accent} />
                <Stop offset="1" stopColor={c.brass} />
              </LinearGradient>
            </Defs>
            <Circle cx={27} cy={27} r={27} fill="url(#gm-fab)" />
          </Svg>
          <Ph name="play" weight="fill" size={24} color={c.bg} />
        </Pressable>
        {TABS.slice(2).map((tab, i) => (
          <TabItem
            key={tab.route}
            tab={tab}
            active={activeIdx === i + 2}
            t={t}
            onLayout={measure(i + 2)}
          />
        ))}
      </View>
    </View>
  );
}

function TabItem({
  tab,
  active,
  t,
  onLayout,
}: {
  tab: Tab;
  active: boolean;
  t: TFunction;
  onLayout: (e: { nativeEvent: { layout: { x: number; width: number } } }) => void;
}): React.JSX.Element {
  const c = useTheme();
  const raw = t(tab.labelKey);
  const label = tab.upper === true ? raw.toUpperCase() : raw;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={tab.go}
      onLayout={onLayout}
      style={styles.item}
    >
      <Ph name={tab.icon} weight={active ? 'fill' : 'regular'} size={22} color={active ? c.text : c.textTertiary} />
      <Text numberOfLines={1} style={[styles.itemLabel, { color: active ? c.text : c.textTertiary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 18, right: 18 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 74,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    // Flutter: BoxShadow(0x4D000000, blur 32, offset (0,12))
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  pill: { position: 'absolute', top: 11, bottom: 11, borderRadius: 20 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  itemLabel: { fontSize: 9.5, fontWeight: '600', letterSpacing: 0.2, marginTop: 3, paddingHorizontal: 6 },
  fab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
    // Flutter: accent @0.45, blur 18, offset (0, 6)
    shadowOpacity: 0.45,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
