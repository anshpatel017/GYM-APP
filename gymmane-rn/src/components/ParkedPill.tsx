import React, { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT, useLocale } from '../i18n/useT';
import { localizedExerciseName } from '../catalog/catalogI18n';
import { durationLabel } from '../utils/num';
import { Ph } from '../icons/Ph';

/** Dart sessionParked: a live, unfinished session while you are somewhere else. */
export function sessionIsParked(): boolean {
  const s = store.getState();
  const live = s.data?.collections.live;
  return live != null && !live.complete && s.route !== 'session' && s.showNav();
}

/**
 * The "PAUSED · <exercise> · <elapsed> · ▶" bar that floats above the nav while a
 * workout is parked. Ported from _ParkedPill in lib/app/app_shell.dart.
 */
export function ParkedPill(): React.JSX.Element | null {
  useStore((s) => s.sessionRev);
  useStore((s) => s.route);
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [, setTick] = useState(0);
  const enter = React.useRef(new Animated.Value(0)).current;

  const parked = sessionIsParked();

  useEffect(() => {
    if (!parked) return undefined;
    const id = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [parked]);

  useEffect(() => {
    Animated.timing(enter, {
      toValue: parked ? 1 : 0,
      duration: 320,
      useNativeDriver: false,
    }).start();
  }, [parked, enter]);

  if (!parked || data == null) return null;
  const live = data.collections.live;
  if (live == null) return null;

  const ex = live.exercises[Math.max(0, Math.min(live.currentIndex, live.exercises.length - 1))];
  const elapsed = durationLabel(store.getState().sessionElapsedSec());

  const glass = {
    backgroundColor: c.navBg,
    borderColor: c.border,
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
  } as unknown as ViewStyle;

  return (
    <Animated.View
      // 18 gutter + 74 nav height + 10 gap, as in app_shell.dart
      style={[
        styles.wrap,
        {
          bottom: 18 + 74 + 10 + insets.bottom,
          opacity: enter,
          transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }],
        },
      ]}
      pointerEvents="box-none"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('resumeWorkout')}
        onPress={() => store.getState().setRoute('session')}
        style={({ pressed }) => [
          styles.pill,
          glass,
          { transform: [{ scale: pressed ? 0.97 : 1 }] },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.paused, { color: c.textTertiary }]}>{t('paused')}</Text>
          <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>
            {ex == null ? '' : localizedExerciseName(ex.id, locale, ex.name)}
          </Text>
        </View>
        <Text style={[styles.elapsed, { color: c.textSecondary }]}>{elapsed}</Text>
        <View style={[styles.play, { backgroundColor: c.ember }]}>
          <Ph name="play" weight="fill" size={16} color={c.onEmber} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 18, right: 18 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  paused: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2 },
  name: { fontSize: 14.5, fontWeight: '700', marginTop: 2 },
  elapsed: { fontSize: 14, fontWeight: '700', marginHorizontal: 12 },
  play: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
