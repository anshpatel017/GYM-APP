import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { RollingText } from './RollingText';
import { clockLabel } from '../state/sessionLogic';

/**
 * Port of TimerPanel in lib/widgets/timer_panel.dart: the rest / hold clock.
 * A −15 and +15 pill sit either side of a header tab, a row of ticks drains
 * as the time runs down, and the body shows elapsed, the big countdown with
 * its hint, and the set tally. Tapping the panel skips or pauses.
 */
export function TimerPanel({
  label,
  remaining,
  total,
  elapsed,
  elapsedLabel,
  sets,
  setsLabel,
  hint,
  onPress,
  onMinus,
  onPlus,
  color,
}: {
  label: string;
  remaining: number;
  total: number;
  elapsed: string;
  elapsedLabel: string;
  sets: string;
  setsLabel: string;
  hint: string;
  onPress: () => void;
  onMinus?: () => void;
  onPlus?: () => void;
  color?: string;
}): React.JSX.Element {
  const c = useTheme();
  const accent = color ?? c.sage;
  const left = total <= 0 ? 0 : Math.min(1, Math.max(0, remaining / total));

  const nudge = (glyph: string, press?: () => void): React.JSX.Element =>
    press == null ? (
      <View style={{ width: 56 }} />
    ) : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={glyph}
        onPress={press}
        style={[styles.nudge, { backgroundColor: c.bgRaised }]}
      >
        <Text style={[styles.nudgeText, { color: c.textSecondary }]}>{glyph}</Text>
      </Pressable>
    );

  const stat = (value: string, caption: string, align: 'flex-start' | 'flex-end'): React.JSX.Element => (
    <View style={{ flex: 1, alignItems: align }}>
      <RollingText value={value} fontSize={19} style={{ ...styles.statValue, color: c.text }} />
      <Text style={[styles.statCaption, { color: c.textTertiary }]}>{caption.toUpperCase()}</Text>
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${clockLabel(remaining)}`}
      accessibilityHint={hint}
      onPress={onPress}
    >
      <View style={styles.headerRow}>
        {nudge('−15', onMinus)}
        <View style={[styles.tab, { backgroundColor: c.bgRaised2 }]}>
          <Text style={[styles.tabText, { color: c.text }]}>{label.toUpperCase()}</Text>
        </View>
        {nudge('+15', onPlus)}
      </View>

      <View style={[styles.body, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
        <Ticks left={left} lit={accent} dim={c.bgRaised2} />
        <View style={styles.row}>
          {stat(elapsed, elapsedLabel, 'flex-start')}
          <View style={{ alignItems: 'center' }}>
            <RollingText
              value={clockLabel(remaining)}
              countsDown
              fontSize={36}
              style={{ ...styles.clock, color: c.text }}
            />
            <Text style={[styles.hint, { color: accent }]}>{hint.toUpperCase()}</Text>
          </View>
          {stat(sets, setsLabel, 'flex-end')}
        </View>
      </View>
    </Pressable>
  );
}

/** Dart _Ticks: a fixed row of 3px bars; the drained ones shorten and dim. */
const TICK_COUNT = 38;

function Ticks({ left, lit, dim }: { left: number; lit: string; dim: string }): React.JSX.Element {
  const drained = Math.floor((1 - left) * TICK_COUNT);
  return (
    <View style={styles.ticks}>
      {Array.from({ length: TICK_COUNT }, (_, i) => (
        <View
          key={i}
          style={{
            width: 3,
            height: i < drained ? 14 : 22,
            borderRadius: 2,
            backgroundColor: i < drained ? dim : lit,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { height: 40, flexDirection: 'row', alignItems: 'flex-end' },
  tab: {
    flex: 1,
    height: 40,
    marginHorizontal: 10,
    paddingTop: 9,
    alignItems: 'center',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  tabText: { fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  nudge: { width: 56, height: 32, marginBottom: 4, borderRadius: 100, alignItems: 'center', justifyContent: 'center' },
  nudgeText: { fontSize: 12.5, fontWeight: '800' },
  body: {
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
  },
  ticks: { height: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 14 },
  clock: { fontWeight: '800' },
  hint: { fontSize: 10, fontWeight: '800', letterSpacing: 1.6, marginTop: 4 },
  statValue: { fontWeight: '800' },
  statCaption: { fontSize: 9.5, fontWeight: '700', letterSpacing: 1.5, marginTop: 3 },
});
