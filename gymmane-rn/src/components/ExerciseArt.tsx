import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { ART_MODULES } from '../catalog/artModules';
import ART_BOUNDS from '../catalog/data/artBounds.json';
import { loadArtText } from '../platform/artLoader';
import { Shimmer } from './Shimmer';

/** [x, y, width, height] in the frames' own user units. */
type Bounds = [number, number, number, number];

const BOUNDS = ART_BOUNDS as unknown as Record<string, Bounds | undefined>;

interface Art {
  frames: string[];
  bounds: Bounds;
}

/** Dart _cache/_cacheLimit: keep the last 32 slugs decoded. */
const CACHE_LIMIT = 32;
const cache = new Map<string, Art>();
const pending = new Map<string, Promise<Art | null>>();

export function hasArt(slug: string): boolean {
  return slug !== '' && ART_MODULES[slug] != null && BOUNDS[slug] != null;
}

async function loadArt(slug: string): Promise<Art | null> {
  const hit = cache.get(slug);
  if (hit != null) {
    cache.delete(slug);
    cache.set(slug, hit); // refresh LRU position
    return hit;
  }
  const already = pending.get(slug);
  if (already != null) return already;

  const job = (async (): Promise<Art | null> => {
    try {
      const mod = ART_MODULES[slug];
      const bounds = BOUNDS[slug];
      if (mod == null || bounds == null) return null;
      const text = await loadArtText(mod);
      if (text == null) return null;
      const frames = text
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      if (frames.length === 0) return null;
      const art: Art = { frames, bounds };
      cache.set(slug, art);
      if (cache.size > CACHE_LIMIT) {
        const oldest = cache.keys().next().value;
        if (oldest != null) cache.delete(oldest);
      }
      return art;
    } catch {
      return null;
    } finally {
      pending.delete(slug);
    }
  })();
  pending.set(slug, job);
  return job;
}

/**
 * One exercise drawing, ported from lib/widgets/exercise_art.dart.
 *
 * The frames are filled even-odd paths in their own coordinate space; the
 * viewBox is the union of their bounds, padded by 7% of the shorter side the
 * way _ArtPainter does, so the figure sits centred with the same breathing room.
 *
 * `live` ping-pongs through the frames (0→1→2→1→0) with the same late
 * cross-fade Flutter uses: the outgoing frame holds until 72% of the step, then
 * eases across.
 */
export function ExerciseArt({
  slug,
  size,
  radius = 20,
  live = false,
  bordered = true,
  color,
  fill = false,
}: {
  slug: string;
  size: number;
  radius?: number;
  live?: boolean;
  bordered?: boolean;
  color?: string;
  /**
   * Dart's ExerciseMedia takes a height and fills the width it is given;
   * `fill` does the same here, with the drawing centred in the wider box.
   */
  fill?: boolean;
}): React.JSX.Element {
  const c = useTheme();
  const [art, setArt] = useState<Art | null>(() => cache.get(slug) ?? null);
  const [loading, setLoading] = useState(art == null && hasArt(slug));
  const t = useRef(new Animated.Value(0)).current;
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    let alive = true;
    const hit = cache.get(slug);
    if (hit != null) {
      setArt(hit);
      setLoading(false);
      return () => {
        alive = false;
      };
    }
    if (!hasArt(slug)) {
      setArt(null);
      setLoading(false);
      return () => {
        alive = false;
      };
    }
    setLoading(true);
    void loadArt(slug).then((a) => {
      if (!alive) return;
      setArt(a);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [slug]);

  // Dart: a 2.6s loop walks the ping-pong sequence.
  const frameCount = art?.frames.length ?? 0;
  useEffect(() => {
    if (!live || frameCount < 2) return undefined;
    const steps = (frameCount - 1) * 2;
    const stepMs = 2600 / steps;
    let i = 0;
    const id = setInterval(() => {
      i = (i + 1) % steps;
      const ascending = i < frameCount - 1;
      setPhase(ascending ? i : steps - i);
    }, stepMs);
    return () => clearInterval(id);
  }, [live, frameCount, t]);

  const box: React.ComponentProps<typeof View>['style'] = {
    ...(fill ? { alignSelf: 'stretch' as const, alignItems: 'center' as const, justifyContent: 'center' as const } : { width: size }),
    height: size,
    borderRadius: radius,
    backgroundColor: c.bgRaised2,
    overflow: 'hidden',
    ...(bordered ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.border } : null),
  };

  if (loading) {
    return (
      <View style={box}>
        <Shimmer width={size} height={size} radius={radius} />
      </View>
    );
  }
  if (art == null) return <View style={box} />;

  const [bx, by, bw, bh] = art.bounds;
  // _ArtPainter: pad by 7% of the shorter side, then fit the box inside.
  const pad = Math.min(bw, bh) * 0.07;
  const side = Math.max(bw, bh) + pad * 2;
  const vx = bx - pad - (side - bw - pad * 2) / 2;
  const vy = by - pad - (side - bh - pad * 2) / 2;
  const d = art.frames[Math.min(phase, art.frames.length - 1)] ?? art.frames[0]!;

  return (
    <View style={box}>
      <Svg width={size} height={size} viewBox={`${vx} ${vy} ${side} ${side}`}>
        <Path d={d} fill={color ?? c.text} fillRule="evenodd" />
      </Svg>
    </View>
  );
}

export { Easing };
