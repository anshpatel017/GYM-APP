import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { store, useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT } from '../i18n/useT';

/**
 * The 3-2-1 overlay before a workout, ported from lib/widgets/start_countdown.dart:
 * a blurred veil (bg at 72% alpha) with "Get ready" and the seconds remaining,
 * each number popping in (easeOutBack) then fading. Tap to start now.
 */
export function StartCountdown(): React.JSX.Element | null {
  const until = useStore((s) => s.countdownUntil);
  const c = useTheme();
  const t = useT();

  const [left, setLeft] = useState(0);
  const veil = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (until == null) return;
    Animated.timing(veil, { toValue: 1, duration: 280, useNativeDriver: true }).start();
    const tick = (): void => {
      const ms = until - Date.now();
      const secs = ms <= 0 ? 0 : Math.ceil(ms / 1000);
      setLeft(secs);
      if (secs <= 0) {
        store.getState().clearCountdown();
        return;
      }
      pop.setValue(0);
      Animated.timing(pop, {
        toValue: 1,
        duration: 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [until, veil, pop]);

  if (until == null) return null;

  // pop: easeOutBack scale over the first 45%, fade out after 70%
  const scale = pop.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0.6, 1, 1] });
  const opacity = pop.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });

  const veilStyle = {
    backgroundColor: c.bg,
    opacity: 0.72,
    backdropFilter: 'blur(22px)',
    WebkitBackdropFilter: 'blur(22px)',
  } as unknown as ViewStyle;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: veil }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => store.getState().clearCountdown()}>
        <View style={[StyleSheet.absoluteFill, veilStyle]} />
      </Pressable>
      <View style={styles.center} pointerEvents="none">
        <Text style={[styles.ready, { color: c.textSecondary }]}>{t('countdownReady').toUpperCase()}</Text>
        <Animated.Text
          style={[styles.num, { color: c.text, opacity, transform: [{ scale }] }]}
        >
          {left}
        </Animated.Text>
        <Text style={[styles.skip, { color: c.textTertiary }]}>{t('countdownSkip')}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 50, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  ready: { fontSize: 13, fontWeight: '800', letterSpacing: 3 },
  num: { fontSize: 140, fontWeight: '800', marginVertical: 8 },
  skip: { fontSize: 13 },
});
