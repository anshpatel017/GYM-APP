import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { store, useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT } from '../i18n/useT';
import { AWARD_LINES, AWARD_NAMES } from '../catalog/awards';
import { medalAsset } from '../catalog/medalAssets';

/** One piece of confetti, seeded deterministically from the award id. */
interface Bit {
  x: number;
  delay: number;
  /** Dart's per-bit fall duration, as a fraction of the sweep. */
  fall: number;
  sway: number;
  spin: number;
  w: number;
  h: number;
  hue: string;
}

/** Dart _confettiColors: seven fixed brights, not the theme's own palette. */
const CONFETTI = ['#FF4D6D', '#4CC3FF', '#57D68D', '#FFC93C', '#B06CFF', '#FF8A3D', '#F4F6FA'];

/** Where the sway sine is sampled across a bit's life. */
const SWAY_SAMPLES = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

/**
 * Dart's life = (t - delay) / fall. Each bit lives on its own slice of the
 * sweep, so its stops have to be mapped back onto the shared 0..1 driver.
 */
function lifeStops(b: Bit): { at: (us: number[]) => number[] } {
  return {
    at: (us) => {
      const out = us.map((u) => b.delay + u * b.fall);
      // interpolate() needs a strictly increasing input range.
      for (let i = 1; i < out.length; i++) {
        if (out[i]! <= out[i - 1]!) out[i] = out[i - 1]! + 1e-4;
      }
      return out;
    },
  };
}

/** A tiny deterministic PRNG so the same award always confettis the same way. */
function seeded(id: string): () => number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    h = (h * 1664525 + 1013904223) >>> 0;
    return h / 0x100000000;
  };
}

/**
 * The medal celebration, ported from lib/widgets/award_celebration.dart:
 * a dimmed veil, the medal popping in, the award's name and line, and a
 * dismiss button. Flutter also offers "save as image", which needs the native
 * gallery (F6), so that button is not here.
 */
export function AwardCelebration(): React.JSX.Element | null {
  useStore((s) => s.pendingAwards);
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();

  const id = store.getState().nextCelebration();

  // Dart: 900ms pop for the medal, 5200ms for the confetti sweep.
  const { width, height } = useWindowDimensions();
  const pop = useRef(new Animated.Value(0)).current;
  const fall = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  // Dart _seedBits: 84 pieces, a third of them long strips, each with its own
  // delay, fall time, sway and spin.
  const bits = useMemo<Bit[]>(() => {
    if (id == null) return [];
    const rnd = seeded(id);
    return Array.from({ length: 84 }, () => {
      const strip = rnd() < 0.35;
      return {
        x: rnd(),
        delay: rnd() * 0.3,
        fall: 0.34 + rnd() * 0.12,
        sway: (rnd() - 0.5) * 0.16,
        spin: (rnd() - 0.5) * 15,
        w: strip ? 5 : 8 + rnd() * 4,
        h: strip ? 16 + rnd() * 8 : 8 + rnd() * 4,
        hue: CONFETTI[Math.floor(rnd() * CONFETTI.length)] ?? CONFETTI[0]!,
      };
    });
  }, [id]);

  useEffect(() => {
    if (id == null) return;
    pop.setValue(0);
    fall.setValue(0);
    spin.setValue(0);
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 6, tension: 70 }),
      Animated.timing(spin, {
        toValue: 1,
        duration: 1100,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(fall, {
        toValue: 1,
        duration: 5200,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ]).start();
  }, [id, pop, fall, spin]);

  if (id == null || data == null) return null;
  const art = medalAsset(id, false);

  const veil = {
    backgroundColor: 'rgba(0,0,0,0.72)',
    backdropFilter: 'blur(22px)',
    WebkitBackdropFilter: 'blur(22px)',
  } as unknown as ViewStyle;

  return (
    <View style={[StyleSheet.absoluteFill, styles.root, veil]} pointerEvents="box-none">
      {/* confetti first, so it falls behind the medal */}
      {bits.map((b, i) => {
        const life = lifeStops(b);
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: `${b.x * 100}%`,
              width: b.w,
              height: b.h,
              marginLeft: -b.w / 2,
              marginTop: -b.h / 2,
              borderRadius: 1.6,
              backgroundColor: b.hue,
              // Dart: in over the first 5% of its life, out over the last 14%.
              opacity: fall.interpolate({
                inputRange: life.at([0, 0.05, 0.86, 1]),
                outputRange: [0, 1, 1, 0],
                extrapolate: 'clamp',
              }),
              transform: [
                {
                  translateY: fall.interpolate({
                    inputRange: life.at([0, 1]),
                    outputRange: [(-0.08 * height), (-0.08 + 1.22) * height],
                    extrapolate: 'clamp',
                  }),
                },
                {
                  // sin(life * 5.4 + x * 9) * sway, sampled so the native
                  // driver can interpolate between the samples.
                  translateX: fall.interpolate({
                    inputRange: life.at(SWAY_SAMPLES),
                    outputRange: SWAY_SAMPLES.map((u) => Math.sin(u * 5.4 + b.x * 9) * b.sway * width),
                    extrapolate: 'clamp',
                  }),
                },
                {
                  rotate: fall.interpolate({
                    inputRange: life.at([0, 1]),
                    outputRange: ['0deg', `${(b.spin * 180) / Math.PI}deg`],
                    extrapolate: 'clamp',
                  }),
                },
              ],
            }}
          />
        );
      })}

      <Animated.View
        style={{
          alignItems: 'center',
          paddingHorizontal: 32,
          opacity: pop,
          transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
        }}
      >
        {/* Dart MedalSpin(spinIn: true): the medal lands out of a full turn.
            Its 3D face is a fragment shader we cannot run here, so the
            pre-rendered art turns instead and hides on the back half. */}
        {art != null ? (
          <Animated.View
            style={{
              transform: [
                { perspective: 900 },
                {
                  rotateY: spin.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['-360deg', '0deg'],
                  }),
                },
              ],
              backfaceVisibility: 'hidden',
            }}
          >
            <Image source={art} style={styles.medal} resizeMode="contain" />
          </Animated.View>
        ) : null}
        <Text style={[styles.kicker, { color: c.brass }]}>{t('awardUnlocked').toUpperCase()}</Text>
        <Text style={[styles.name, { color: c.text }]}>{AWARD_NAMES[id]}</Text>
        <Text style={[styles.line, { color: c.textSecondary }]}>{AWARD_LINES[id]}</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('awardNice')}
          onPress={() => store.getState().celebrationShown()}
          style={[styles.button, { backgroundColor: c.accent }]}
        >
          <Text style={[styles.buttonText, { color: c.bg }]}>{t('awardNice')}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', zIndex: 40, overflow: 'hidden' },
  medal: { width: 150, height: 150 },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1.6, marginTop: 18 },
  name: { fontSize: 26, fontWeight: '800', marginTop: 8, textAlign: 'center' },
  line: { fontSize: 13.5, fontWeight: '500', lineHeight: 19, marginTop: 8, textAlign: 'center' },
  button: { height: 52, borderRadius: 26, paddingHorizontal: 44, alignItems: 'center', justifyContent: 'center', marginTop: 26 },
  buttonText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
});
