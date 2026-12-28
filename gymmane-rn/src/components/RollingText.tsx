import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Per-character rolling number text, ported from lib/widgets/rolling_text.dart:
 * each changed character slides out upward while the new one slides in from
 * below (420ms, easeOutCubic in / easeInCubic out).
 */
export function RollingText({
  value,
  style,
  fontSize = 16,
  countsDown,
}: {
  value: string;
  style?: TextStyle | TextStyle[];
  fontSize?: number;
  /** Dart countsDown: force the roll downward (a clock), whatever the digits say. */
  countsDown?: boolean;
}): React.JSX.Element {
  const chars = String(value).split('');
  const up = useRollDirection(value, countsDown);
  return (
    // Dart rolling_text.dart lays these out with TextDirection.ltr, so a
    // value like "0d" or "1 t" is not reordered inside an RTL screen.
    <View style={[styles.row, LTR]}>
      {chars.map((ch, i) => (
        <RollingChar key={`${i}-${chars.length}`} ch={ch} style={style} fontSize={fontSize} up={up} />
      ))}
    </View>
  );
}

/**
 * Dart didUpdateWidget: countsDown forces the direction, otherwise it comes
 * from whether the number grew or shrank, and holds when it cannot tell.
 */
function useRollDirection(value: string, countsDown?: boolean): boolean {
  const up = useRef(true);
  const last = useRef(value);
  if (value !== last.current) {
    if (countsDown != null) {
      up.current = !countsDown;
    } else {
      const a = numeric(last.current);
      const b = numeric(value);
      if (a != null && b != null && a !== b) up.current = b > a;
    }
    last.current = value;
  }
  return up.current;
}

/** Dart _numeric: the digits in a label, so "12 kg" compares as 12. */
function numeric(s: string): number | null {
  const m = s.replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m == null ? null : parseFloat(m[0]);
}

function RollingChar({
  ch,
  style,
  fontSize,
  up,
}: {
  ch: string;
  style?: TextStyle | TextStyle[];
  fontSize: number;
  up: boolean;
}): React.JSX.Element {
  const [cur, setCur] = useState(ch);
  const [prev, setPrev] = useState<string | null>(null);
  const anim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (ch === cur) return;
    setPrev(cur);
    setCur(ch);
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setPrev(null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ch]);

  const line = fontSize * 1.15;
  // Rolling "up" brings the new glyph from below; down reverses both halves.
  const from = up ? line : -line;
  const inY = anim.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  const outY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -from] });
  const outOpacity = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  return (
    <View style={{ height: line, overflow: 'hidden', justifyContent: 'center' }}>
      <Animated.Text style={[style, { transform: [{ translateY: inY }], opacity: anim }]}>{cur}</Animated.Text>
      {prev != null ? (
        <Animated.Text
          style={[
            style,
            styles.outgoing,
            { transform: [{ translateY: outY }], opacity: outOpacity },
          ]}
        >
          {prev}
        </Animated.Text>
      ) : null}
    </View>
  );
}

/** react-native-web honours this; on native the row is already LTR. */
const LTR = { direction: 'ltr' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  outgoing: { position: 'absolute', left: 0, right: 0 },
});
