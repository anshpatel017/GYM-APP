import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Line, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { type GymColors } from '../theme/tokens';
import { Ph } from '../icons/Ph';
import { mediaPathFor } from '../platform/mediaStore';
import { type ProgressEntry } from '../models/progressShot';

const HEIGHT = 14;
const INSET = 5;

/**
 * Dart's `_track` and `_TrackPainter` from lib/screens/progress_screen.dart:
 * the rail between the two shots on the Progress timeline card, with a dot
 * for every progress entry that falls between them.
 *
 * `spots` are already normalised 0..1 across the span; `open` is Dart's
 * one-entry state, where the rail is dashed and trails off rather than
 * joining two ends.
 */
export function PhotoTrack({
  spots,
  label,
  open = false,
  width,
}: {
  spots: readonly number[];
  label?: string | null;
  open?: boolean;
  /** Measured, because an SVG needs its width in numbers. */
  width: number;
}): React.JSX.Element {
  const c = useTheme();
  const y = HEIGHT / 2;
  const w = Math.max(0, width - INSET * 2);

  return (
    <View style={{ alignItems: 'center' }}>
      {label != null ? (
        <>
          <Text numberOfLines={1} style={[styles.label, { color: c.text }]}>
            {label}
          </Text>
          <View style={{ height: 8 }} />
        </>
      ) : null}
      <Svg width={width} height={HEIGHT}>
        {open ? (
          <>
            {/* Dart: 4px of rail every 8px, then a single dot at the start. */}
            {Array.from({ length: Math.ceil(width / 8) }, (_, i) => i * 8).map((x) => (
              <Line
                key={x}
                x1={x}
                y1={y}
                x2={Math.min(x + 4, width)}
                y2={y}
                stroke={c.border}
                strokeWidth={2}
                strokeLinecap="round"
              />
            ))}
            <Circle cx={INSET} cy={y} r={5} fill={c.accent} />
          </>
        ) : (
          <>
            <Defs>
              <LinearGradient id="gm-track" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={c.accent} stopOpacity={0.25} />
                <Stop offset="1" stopColor={c.accent} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Line x1={0} y1={y} x2={width} y2={y} stroke={c.border} strokeWidth={2} strokeLinecap="round" />
            <Line
              x1={INSET}
              y1={y}
              x2={INSET + w}
              y2={y}
              stroke="url(#gm-track)"
              strokeWidth={2}
              strokeLinecap="round"
            />
            {spots.map((s, i) => {
              // Dart: the two ends are larger and filled, the ones between are
              // smaller and hollow, so the pair you are comparing stands out.
              const edge = s <= 0.001 || s >= 0.999;
              const r = edge ? 5 : 3.5;
              const cx = INSET + w * s;
              return (
                <React.Fragment key={i}>
                  <Circle cx={cx} cy={y} r={r} fill={c.bgRaised} />
                  {edge ? (
                    <Circle cx={cx} cy={y} r={r} fill={c.accent} />
                  ) : (
                    <Circle
                      cx={cx}
                      cy={y}
                      r={r}
                      fill="none"
                      stroke={c.accent}
                      strokeOpacity={0.7}
                      strokeWidth={2}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </>
        )}
      </Svg>
    </View>
  );
}

/**
 * Dart `_shotThumb`: the entry's first photo in a 0.78 frame, or the
 * placeholder when it has none — and the same placeholder when the file will
 * not load, as Dart's errorBuilder does.
 */
export function ShotThumb({ entry }: { entry: ProgressEntry }): React.JSX.Element {
  const c = useTheme();
  const file = entry.media[0] ?? null;
  const uri = file == null ? null : mediaPathFor(file);
  const [failed, setFailed] = React.useState(false);
  return (
    <View style={[styles.thumb, { backgroundColor: c.bgRaised2, borderColor: c.border }]}>
      {uri == null || failed ? (
        <Ph name="image" size={16} color={c.textTertiary} />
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

/** Dart's empty slot beside a single shot: a dashed-looking frame with a plus. */
export function AddShotSlot({ c }: { c: GymColors }): React.JSX.Element {
  return (
    <View style={[styles.thumb, { borderColor: c.border, borderWidth: 1.4 }]}>
      <Ph name="plus" size={16} color={c.textTertiary} />
    </View>
  );
}

/** Dart's 66-wide columns either side of the track. */
export const THUMB_WIDTH = 66;

const styles = StyleSheet.create({
  label: { fontSize: 13.5, fontWeight: '700' },
  // Dart AspectRatio 0.78 at radius 12.
  thumb: {
    width: THUMB_WIDTH,
    aspectRatio: 0.78,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
