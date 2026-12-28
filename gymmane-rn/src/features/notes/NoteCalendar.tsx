import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { useT, useLocale } from '../../i18n/useT';
import { monthCells, noteKindsOn } from '../../stats/noteCalendar';
import { fullDate, monthYear, weekdayInitial } from '../../utils/dates';
import { noteKindColor } from './NotesScreen';
import { Ph } from '../../icons/Ph';
import type { GymNote } from '../../models';

/**
 * Port of NoteCalendar in lib/widgets/note_kit.dart: a month of day cells,
 * each carrying up to three dots for the kinds of note written that day.
 * Tapping picks the day; holding opens the kind sheet.
 */
export function NoteCalendar({
  year,
  month,
  selected,
  notes,
  weekStartDay,
  onPick,
  onHold,
  onMonth,
}: {
  year: number;
  /** 1-based, as Dart's DateTime months are. */
  month: number;
  selected: Date;
  notes: readonly GymNote[];
  weekStartDay: number;
  onPick: (day: Date) => void;
  onHold: (day: Date) => void;
  onMonth: (delta: number) => void;
}): React.JSX.Element {
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const today = new Date();
  const cells = monthCells(year, month, weekStartDay);

  const arrow = (dir: -1 | 1, label: string): React.JSX.Element => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => onMonth(dir)}
      style={[styles.arrow, { backgroundColor: c.bgRaised2 }]}
    >
      <Ph name={dir < 0 ? 'caretLeft' : 'caretRight'} weight="bold" size={13} color={c.text} />
    </Pressable>
  );

  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised }]}>
      <View style={styles.monthRow}>
        {arrow(-1, t('notePrevMonth'))}
        <Text style={[styles.monthName, { color: c.text }]}>
          {monthYear(new Date(year, month - 1, 1), locale)}
        </Text>
        {arrow(1, t('noteNextMonth'))}
      </View>

      <View style={styles.weekRow}>
        {Array.from({ length: 7 }, (_, i) => {
          // Dart weekdayAt(i): the i-th column, from the week-start setting.
          const weekday = ((weekStartDay - 1 + i) % 7) + 1;
          return (
            <Text key={i} style={[styles.weekday, { color: c.textTertiary }]}>
              {weekdayInitial(weekday, locale).toUpperCase()}
            </Text>
          );
        })}
      </View>

      <View style={styles.grid}>
        {cells.map((n, i) =>
          n == null ? (
            <View key={i} style={styles.cell} />
          ) : (
            <Cell
              key={i}
              c={c}
              day={new Date(year, month - 1, n)}
              today={today}
              selected={selected}
              kinds={noteKindsOn(notes, new Date(year, month - 1, n))}
              label={fullDate(new Date(year, month - 1, n), locale)}
              onPick={onPick}
              onHold={onHold}
            />
          ),
        )}
      </View>
    </View>
  );
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function Cell({
  c,
  day,
  today,
  selected,
  kinds,
  label,
  onPick,
  onHold,
}: {
  c: GymColors;
  day: Date;
  today: Date;
  selected: Date;
  kinds: number[];
  label: string;
  onPick: (d: Date) => void;
  onHold: (d: Date) => void;
}): React.JSX.Element {
  const isToday = sameDay(day, today);
  const on = sameDay(day, selected);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={() => onPick(day)}
      onLongPress={() => onHold(day)}
      style={[
        styles.cell,
        styles.dayCell,
        { backgroundColor: on ? c.emberSoft : 'transparent', borderColor: on ? c.ember : 'transparent' },
      ]}
    >
      <Text
        style={{
          fontSize: 13.5,
          fontWeight: isToday || on ? '700' : '500',
          color: on ? c.text : isToday ? c.ember : c.textSecondary,
        }}
      >
        {day.getDate()}
      </Text>
      <View style={styles.dots}>
        {kinds.slice(0, 3).map((k) => (
          <View key={k} style={[styles.dot, { backgroundColor: noteKindColor(c, k) }]} />
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 10 },
  monthRow: { flexDirection: 'row', alignItems: 'center' },
  monthName: { flex: 1, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  arrow: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row', marginTop: 14 },
  weekday: { flex: 1, fontSize: 10.5, fontWeight: '600', letterSpacing: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  cell: { width: `${100 / 7}%`, height: 46 },
  dayCell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dots: { flexDirection: 'row', gap: 3, height: 5, marginTop: 4 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
});
