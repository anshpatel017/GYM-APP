import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { useT } from '../i18n/useT';
import { titleCase } from '../utils/format';
import { Ph } from '../icons/Ph';

/**
 * Port of StopwatchCard in lib/widgets/stopwatch_card.dart: a plain
 * start/pause stopwatch under the exercise settings. It ticks five times a
 * second like Dart's Timer.periodic, and Reset only appears once it has run.
 */
export function StopwatchCard(): React.JSX.Element {
  const c = useTheme();
  const t = useT();
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  // Wall-clock based, so a backgrounded tab does not lose time the way a
  // counter incremented per tick would.
  const startedAt = useRef<number | null>(null);
  const before = useRef(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setElapsed(before.current + (startedAt.current == null ? 0 : Date.now() - startedAt.current));
    }, 200);
    return () => clearInterval(id);
  }, [running]);

  const toggle = (): void => {
    if (running) {
      before.current += startedAt.current == null ? 0 : Date.now() - startedAt.current;
      startedAt.current = null;
      setElapsed(before.current);
      setRunning(false);
    } else {
      startedAt.current = Date.now();
      setRunning(true);
    }
  };

  const reset = (): void => {
    before.current = 0;
    startedAt.current = null;
    setElapsed(0);
    setRunning(false);
  };

  const s = Math.floor(elapsed / 1000);
  const label = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised }]}>
      <Ph name="timer" size={20} color={running ? c.text : c.textSecondary} />
      <Text style={[styles.time, { color: c.text }]}>{label}</Text>
      <View style={{ flex: 1 }} />
      {s > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t('reset')} onPress={reset} hitSlop={8}>
          <Text style={[styles.reset, { color: c.textSecondary }]}>{titleCase(t('reset'))}</Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={running ? t('livePause') : t('liveResume')}
        onPress={toggle}
        style={[styles.btn, { backgroundColor: running ? c.bgRaised2 : c.ember }]}
      >
        <Ph name={running ? 'pause' : 'play'} weight="fill" size={20} color={running ? c.text : c.onEmber} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, paddingHorizontal: 18, paddingVertical: 16, marginTop: 20 },
  time: { fontSize: 28, fontWeight: '800', marginLeft: 14 },
  reset: { fontSize: 12.5, fontWeight: '600', marginRight: 14 },
  btn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
