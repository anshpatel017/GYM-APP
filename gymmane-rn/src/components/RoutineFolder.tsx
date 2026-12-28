import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { store } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT } from '../i18n/useT';
import { folderHue, routineTitle } from '../state/routineLogic';
import { lerpColor } from '../theme/heat';
import { titleCase } from '../utils/format';
import { Ph } from '../icons/Ph';
import type { Routine } from '../models';

const TAB = 16;

/**
 * Port of RoutineFolder in lib/widgets/routine_folder.dart: a manila folder
 * in the routine's own hue — a tab, two sheets of paper peeking out, the
 * front panel with the name and count, and a footer that starts the workout.
 */
export function RoutineFolder({
  routine,
  onMenu,
}: {
  routine: Routine;
  onMenu: () => void;
}): React.JSX.Element {
  const c = useTheme();
  const t = useT();
  const n = routine.exerciseIds.length;
  const hue = folderHue(routine);
  const dark = isDark(c.bg);
  const back = lerpColor(hue, '#000000', dark ? 0.42 : 0.18);
  const front = lerpColor(c.bgRaised2, hue, dark ? 0.14 : 0.3);
  const ink = lerpColor(hue, '#000000', 0.35);

  const line = (alpha: number, width: string): React.JSX.Element => (
    <View style={{ height: 4, borderRadius: 2, width: width as `${number}%`, backgroundColor: withAlpha(ink, alpha) }} />
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={routineTitle(routine, t('newRoutine'))}
      onPress={() => store.getState().openRoutine(routine.id)}
      style={styles.card}
    >
      {/* the tab, then the folder body */}
      <View style={[styles.tab, { backgroundColor: c.bgRaised }]} />
      <View style={[styles.body, { backgroundColor: c.bgRaised }]} />

      {/* two sheets of paper, the back one tilted */}
      <View style={[styles.backPaper, { backgroundColor: back }]} />
      <View style={[styles.frontPaper, { backgroundColor: hue }]}>
        {line(0.45, '100%')}
        <View style={{ height: 5 }} />
        {line(0.2, '55%')}
      </View>

      {/* the front panel */}
      <View style={[styles.panel, { backgroundColor: front, shadowColor: '#000', shadowOpacity: dark ? 0.35 : 0.1 }]}>
        <View style={styles.panelTop}>
          <Text numberOfLines={2} style={[styles.name, { color: c.text }]}>
            {routineTitle(routine, t('newRoutine'))}{' '}
            <Ph name="caretRight" weight="bold" size={13} color={c.textSecondary} />
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('moreOptions')}
            onPress={onMenu}
            hitSlop={6}
            style={[styles.menu, { backgroundColor: withAlpha(c.text, 0.1) }]}
          >
            <Ph name="dotsThreeVertical" weight="bold" size={16} color={c.text} />
          </Pressable>
        </View>
        <View style={{ flex: 1 }} />
        <Text numberOfLines={1} style={[styles.meta, { color: c.textSecondary }]}>
          {[routine.group, t('exerciseCount', { n })].filter((s) => s.length > 0).join(' · ')}
        </Text>
      </View>

      {/* the footer: start it, or go and fill it */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={n > 0 ? titleCase(t('startWorkout')) : t('addExercises')}
        onPress={() =>
          n > 0 ? store.getState().startRoutineSession(routine.id) : store.getState().openRoutine(routine.id)
        }
        style={styles.footer}
      >
        <Ph name={n > 0 ? 'play' : 'plus'} weight={n > 0 ? 'fill' : 'bold'} size={12} color={c.textSecondary} />
        <Text numberOfLines={1} style={[styles.footerText, { color: c.textSecondary }]}>
          {n > 0 ? titleCase(t('startWorkout')) : t('addExercises')}
        </Text>
      </Pressable>
    </Pressable>
  );
}

function isDark(hex: string): boolean {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return true;
  const [r, g, b] = [1, 2, 3].map((i) => parseInt(m[i] as string, 16) / 255) as [number, number, number];
  const lin = (v: number): number => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) < 0.5;
}

function withAlpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return hex;
  return `rgba(${parseInt(m[1] as string, 16)}, ${parseInt(m[2] as string, 16)}, ${parseInt(m[3] as string, 16)}, ${a})`;
}

const styles = StyleSheet.create({
  card: { height: 196 },
  tab: { position: 'absolute', left: 0, top: 0, width: 74, height: TAB + 24, borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  body: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: TAB,
    bottom: 0,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  backPaper: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: TAB + 8,
    height: 64,
    borderRadius: 12,
    transform: [{ rotate: '-1.03deg' }], // Dart's -0.018 rad
  },
  frontPaper: {
    position: 'absolute',
    left: 8,
    right: 8,
    top: TAB + 16,
    height: 64,
    borderRadius: 12,
    paddingTop: 12,
    paddingLeft: 14,
    paddingRight: 40,
  },
  panel: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: TAB + 50,
    bottom: 46,
    borderRadius: 18,
    paddingTop: 12,
    paddingLeft: 14,
    paddingRight: 8,
    paddingBottom: 10,
    shadowOffset: { width: 0, height: -3 },
    shadowRadius: 14,
    elevation: 6,
  },
  panelTop: { flexDirection: 'row', alignItems: 'flex-start' },
  name: { flex: 1, fontSize: 16, fontWeight: '800', lineHeight: 18.4 },
  menu: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  meta: { fontSize: 11.5, fontWeight: '600' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  footerText: { fontSize: 13.5, fontWeight: '700' },
});
