import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { type GymColors } from '../theme/tokens';
import { useLocale } from '../i18n/useT';
import { monthShort, weekdayInitial } from '../utils/dates';

const ROWS = 7;
const GAP = 4;

function withAlpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return hex;
  return `rgba(${parseInt(m[1] as string, 16)}, ${parseInt(m[2] as string, 16)}, ${parseInt(m[3] as string, 16)}, ${a})`;
}

/** Dart _color: empty, then four steps of the accent. */
function levelColor(level: number, c: GymColors): string {
  return level <= 0 ? c.heatEmpty : withAlpha(c.accent, [0.3, 0.5, 0.75, 1][level - 1] ?? 1);
}

/**
 * The activity heatmap, ported from Heatmap in lib/widgets/charts.dart:
 * seven rows per column, optional month and weekday labels, and a tappable
 * day. `firstDay` is the date of cell 0, which the labels are derived from.
 */
export function Heatmap({
  levels,
  firstDay,
  labels = false,
  cell: cellProp = 14,
  onTapDay,
}: {
  levels: number[];
  firstDay?: Date;
  labels?: boolean;
  /** Used until the row has been measured; Dart derives it from the width. */
  cell?: number;
  onTapDay?: (index: number, date: Date) => void;
}): React.JSX.Element {
  const c = useTheme();
  const locale = useLocale();
  const [width, setWidth] = useState(0);
  const cols = Math.ceil(levels.length / ROWS);
  const named = labels && firstDay != null;
  const side = named ? 16 : 0;
  const top = named ? 16 : 0;
  // Dart LayoutBuilder: the squares divide up whatever width they are given,
  // so the map always reaches both edges of its card.
  const cell = width > 0 ? (width - side - GAP * (cols - 1)) / cols : cellProp;

  const dayAt = (i: number): Date | null => {
    if (firstDay == null) return null;
    return new Date(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate() + i);
  };

  // Dart: a month label wherever the month changes between columns.
  const months: Array<{ left: number; label: string }> = [];
  if (named && firstDay != null) {
    let lastMonth: number | null = null;
    for (let col = 0; col < cols; col++) {
      const d = dayAt(col * ROWS);
      if (d == null) continue;
      const month = d.getMonth() + 1;
      if (month !== lastMonth && (col > 0 || firstDay.getDate() <= 7)) {
        months.push({ left: side + col * (cell + GAP), label: monthShort(month, locale) });
      }
      lastMonth = month;
    }
  }

  const gridW = cols * cell + (cols - 1) * GAP;
  const gridH = ROWS * cell + (ROWS - 1) * GAP;
  const grid = (
    <Svg width={gridW} height={gridH}>
      {/* Dart box(): a level below zero is a day that has not happened yet,
          and leaves a hole rather than an empty square. */}
      {levels.map((level, i) =>
        level < 0 ? null : (
          <Rect
            key={i}
            x={Math.floor(i / ROWS) * (cell + GAP)}
            y={(i % ROWS) * (cell + GAP)}
            width={cell}
            height={cell}
            rx={3}
            fill={levelColor(level, c)}
          />
        ),
      )}
    </Svg>
  );

  // Taps land on an invisible grid above the SVG, so each day has its own target.
  const taps =
    onTapDay == null ? null : (
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {levels.map((level, i) => {
          if (level < 0) return null;
          const d = dayAt(i);
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={d == null ? `day ${i}` : d.toDateString()}
              onPress={() => (d == null ? undefined : onTapDay(i, d))}
              style={{
                position: 'absolute',
                left: Math.floor(i / ROWS) * (cell + GAP),
                top: (i % ROWS) * (cell + GAP),
                width: cell,
                height: cell,
              }}
            />
          );
        })}
      </View>
    );

  if (!named) {
    return (
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: gridH }}>
        {grid}
        {taps}
      </View>
    );
  }

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: top + gridH }}>
      {months.map((m, i) => (
        <Text key={i} style={[styles.label, { color: c.textTertiary, position: 'absolute', left: m.left, top: 0 }]}>
          {m.label}
        </Text>
      ))}
      {Array.from({ length: ROWS }, (_, r) => {
        const d = dayAt(r);
        return (
          <Text
            key={r}
            style={[
              styles.label,
              {
                color: c.textTertiary,
                position: 'absolute',
                left: 0,
                top: top + r * (cell + GAP) + cell / 2 - 6,
              },
            ]}
          >
            {d == null ? '' : weekdayInitial(d.getDay() === 0 ? 7 : d.getDay(), locale)}
          </Text>
        );
      })}
      <View style={{ position: 'absolute', left: side, top }}>
        {grid}
        {taps}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 9, fontWeight: '600' },
});
