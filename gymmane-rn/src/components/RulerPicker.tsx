import React, { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

/**
 * Ruler picker, ported from lib/widgets/ruler_picker.dart: ticks every 11px, a
 * major tick (with label) every `majorEvery`, a half tick halfway, and a 3x44
 * accent indicator in the middle. Snaps to the nearest step.
 *
 * Dart draws it either way round — `askRuler(vertical: true)` is what the
 * height ruler uses, since a height reads naturally down a column. The two
 * orientations share all the arithmetic and differ only in which axis the
 * ticks, the scroll and the indicator run along.
 */
const GAP = 11;

const clamp = (n: number, lo: number, hi: number): number => Math.min(Math.max(n, lo), hi);

export function RulerPicker({
  value,
  min,
  max,
  step,
  majorEvery = 10,
  height = 86,
  length = 220,
  vertical = false,
  label,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  majorEvery?: number;
  /** The cross-axis size: the strip's height lying flat, its width standing up. */
  height?: number;
  /** How far the strip runs when standing up. Ignored lying flat, where it
   *  takes the width it is given. */
  length?: number;
  vertical?: boolean;
  label?: (v: number) => string;
  onChange: (v: number) => void;
}): React.JSX.Element {
  const c = useTheme();
  const count = Math.round((max - min) / step) + 1;
  const { width: winWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  // Fall back to the window until the container reports its own size, so the
  // ruler is centred on first paint. Vertical gets a sheet-sized guess.
  const fallback = vertical ? length : Math.max(0, winWidth - 40);
  const span = measured > 0 ? measured : fallback;
  const scrollRef = useRef<ScrollView>(null);
  const settling = useRef(false);
  // Only a scroll the user started may change the value. The effect below
  // scrolls to the opening value, and on a long run that emits a momentum-end
  // of its own -- which, taken as a settle, would snap the value to wherever
  // the animation happened to be when it fired.
  const dragging = useRef(false);

  const indexOf = (v: number): number => Math.round((clamp(v, min, max) - min) / step);
  const valueAt = (i: number): number => Math.round((min + i * step) * 1000) / 1000;

  useEffect(() => {
    if (span <= 0 || settling.current) return;
    const to = indexOf(value) * GAP;
    scrollRef.current?.scrollTo(vertical ? { y: to, animated: true } : { x: to, animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, span, vertical]);

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>): void => {
    if (!dragging.current) return;
    dragging.current = false;
    const offset = vertical ? e.nativeEvent.contentOffset.y : e.nativeEvent.contentOffset.x;
    const i = clamp(Math.round(offset / GAP), 0, count - 1);
    const v = valueAt(i);
    settling.current = true;
    scrollRef.current?.scrollTo(
      vertical ? { y: i * GAP, animated: true } : { x: i * GAP, animated: true },
    );
    if (v !== value) onChange(v);
    setTimeout(() => {
      settling.current = false;
    }, 280);
  };

  const pad = Math.max(0, span / 2 - GAP / 2);
  const ticks: React.JSX.Element[] = [];
  for (let i = 0; i < count; i++) {
    const major = i % majorEvery === 0;
    const half = !major && majorEvery % 2 === 0 && i % Math.floor(majorEvery / 2) === 0;
    const len = major ? 34 : half ? 22 : 13;
    const text = label != null ? label(valueAt(i)) : String(Math.round(valueAt(i)));
    ticks.push(
      <View
        key={i}
        style={[
          vertical ? styles.tickSlotV : styles.tickSlot,
          vertical ? { height: GAP } : { width: GAP },
        ]}
      >
        <View
          style={{
            width: vertical ? len : major ? 2 : 1,
            height: vertical ? (major ? 2 : 1) : len,
            borderRadius: 1,
            backgroundColor: major ? c.textSecondary : c.border,
          }}
        />
        {major ? (
          <Text
            style={[
              vertical ? styles.tickLabelV : styles.tickLabel,
              { color: c.textTertiary },
            ]}
            numberOfLines={1}
          >
            {text}
          </Text>
        ) : null}
      </View>,
    );
  }

  return (
    <View
      style={vertical ? { width: height, height: length, alignSelf: 'center' } : { height }}
      onLayout={(e) =>
        setMeasured(vertical ? e.nativeEvent.layout.height : e.nativeEvent.layout.width)
      }
    >
      <ScrollView
        ref={scrollRef}
        horizontal={!vertical}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          vertical
            ? { paddingVertical: pad, alignItems: 'flex-start' }
            : { paddingHorizontal: pad, alignItems: 'flex-start' }
        }
        onScrollBeginDrag={() => {
          dragging.current = true;
        }}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={settle}
        scrollEventThrottle={16}
      >
        {ticks}
      </ScrollView>
      <View
        pointerEvents="none"
        style={[
          vertical ? styles.indicatorV : styles.indicator,
          vertical ? { top: span / 2 - 1.5 } : { left: span / 2 - 1.5 },
          { backgroundColor: c.accent },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tickSlot: { alignItems: 'center', justifyContent: 'flex-start', paddingTop: 6, overflow: 'visible' },
  tickLabel: { position: 'absolute', top: 42, left: (GAP - 36) / 2, width: 36, textAlign: 'center', fontSize: 10 },
  indicator: { position: 'absolute', top: 2, width: 3, height: 44, borderRadius: 2 },
  // Standing up: the slot is a row, so the tick grows to the right and its
  // label sits beyond it rather than beneath.
  tickSlotV: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', paddingLeft: 6, overflow: 'visible' },
  tickLabelV: { position: 'absolute', left: 44, top: (GAP - 12) / 2, width: 44, textAlign: 'left', fontSize: 10 },
  indicatorV: { position: 'absolute', left: 2, height: 3, width: 44, borderRadius: 2 },
});
