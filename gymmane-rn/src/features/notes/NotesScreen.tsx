import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { ScreenHeader } from '../../components/kit';
import { NoteKind, type GymNote } from '../../models';
import { kExerciseById } from '../../catalog/exercises';
import { shortDate } from '../../utils/format';
import { useT, useLocale, type TFunction } from '../../i18n/useT';
import { Ph, type PhName } from '../../icons/Ph';
import { NoteCalendar } from './NoteCalendar';
import { NoteDaySheet } from './NoteDaySheet';
import { notesInMonth, notesOn } from '../../stats/noteCalendar';
import { fullDate, shortDateYear } from '../../utils/dates';
import { daysBetween } from '../../utils/num';
import { localizedExerciseName } from '../../catalog/catalogI18n';

/** Dart's four note kinds, in order; the labels come from the ARB. */
export const NOTE_KIND_KEYS = ['noteKindNote', 'noteKindPlan', 'noteKindDone', 'noteKindPain'];

/** Dart noteDayLabel: Today / Yesterday, else the date without the year. */
export function noteDayLabel(d: Date, t: TFunction, locale: string, now = new Date()): string {
  const diff = daysBetween(d, now);
  if (diff === 0) return t('noteToday');
  if (diff === 1) return t('noteYesterday');
  return now.getFullYear() === d.getFullYear() ? shortDate(d, locale) : shortDateYear(d, locale);
}

/** Dart noteKindColor: info / warn / sage / danger, in kind order. */
export function noteKindColor(c: GymColors, kind: number): string {
  return [c.info, c.warn, c.sage, c.danger][kind] ?? c.info;
}

/** Journal, ported from lib/screens/notes_screen.dart (flat newest-first list). */
export function NotesScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const scope = useStore((s) => s.noteDraftExerciseId);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();

  const [kind, setKind] = useState<number | null>(null);
  // Dart keeps the notes view, month and day in the store; they are transient
  // UI, so RN holds them here.
  const [allView, setAllView] = useState(true);
  const [day, setDay] = useState(() => new Date());
  const [daySheet, setDaySheet] = useState<Date | null>(null);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });

  const scoped = useMemo(() => {
    if (data == null) return [];
    const all = scope ? data.collections.notes.filter((n) => n.exerciseId === scope) : data.collections.notes;
    return [...all].sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [data, scope]);
  // Dart NoteFilterBar: a chip per kind that has notes, with its count.
  const counts = useMemo(() => {
    const out: Record<number, number> = {};
    for (const n of scoped) out[n.kind] = (out[n.kind] ?? 0) + 1;
    return out;
  }, [scoped]);
  const list = kind == null ? scoped : scoped.filter((n) => n.kind === kind);
  if (data == null) return null;

  const scopeName = scope ? localizedExerciseName(scope, locale, kExerciseById.get(scope)?.name ?? '') : '';

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <ScreenHeader
          title={scopeName || t('journal')}
          subtitle={
            allView
              ? t('noteCount', { n: scoped.length })
              : t('noteMonthCount', { n: notesInMonth(scoped, month.year, month.month) })
          }
          onBack={() => store.getState().popRoute('settings')}
          backLabel="‹ Back"
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {/* Dart's header carries both actions, the add one filled. */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('addNote')}
                onPress={() =>
                  store.getState().openNoteEditor({
                    exerciseId: scope,
                    date: allView ? new Date() : day,
                  })
                }
                style={[styles.viewToggle, { backgroundColor: c.ember, borderColor: c.ember }]}
              >
                <Ph name="plus" weight="bold" size={16} color={c.onEmber} />
              </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={allView ? t('noteCalendar') : t('noteAllNotes')}
              onPress={() => setAllView((v) => !v)}
              style={[styles.viewToggle, { backgroundColor: c.bgRaised, borderColor: c.border }]}
            >
              <Ph name={allView ? 'calendarBlank' : 'listBullets'} size={16} color={c.text} />
            </Pressable>
            </View>
          }
        />

        {allView ? null : (
          <View style={{ marginTop: 16 }}>
            <NoteCalendar
              year={month.year}
              month={month.month}
              selected={day}
              notes={scoped}
              weekStartDay={data.settings.weekStartDay}
              onPick={setDay}
              onHold={(d: Date) => {
                setDay(d);
                setDaySheet(d);
              }}
              onMonth={(delta) =>
                setMonth((m) => {
                  const next = new Date(m.year, m.month - 1 + delta, 1);
                  return { year: next.getFullYear(), month: next.getMonth() + 1 };
                })
              }
            />

            <View style={styles.dayRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.dayLabel, { color: c.textTertiary }]}>
                  {noteDayLabel(day, t, locale).toUpperCase()}
                </Text>
                <Text style={[styles.dayDate, { color: c.textTertiary }]}>{fullDate(day, locale)}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('noteAddOnDay')}
                onPress={() => store.getState().openNoteEditor({ exerciseId: scope, date: day })}
                style={[styles.dayPill, { backgroundColor: c.bgRaised }]}
              >
                <Text style={[styles.dayPillText, { color: c.text }]}>{t('noteAddOnDay')}</Text>
              </Pressable>
            </View>

            {notesOn(scoped, day).length === 0 ? (
              <View style={[styles.noneOnDay, { backgroundColor: c.bgRaised }]}>
                <Ph name="notebook" size={20} color={c.textTertiary} />
                <Text style={[styles.noneText, { color: c.textSecondary }]}>{t('noteNoneOnDay')}</Text>
              </View>
            ) : (
              notesOn(scoped, day).map((n) => <NoteCard key={n.id} note={n} c={c} />)
            )}
          </View>
        )}

        {/* Dart NoteFilterBar: All, then a chip per kind that has notes. */}
        {allView && scoped.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterBar}
            keyboardShouldPersistTaps="handled"
          >
            <Chip label={t('noteFilterAll')} tint={c.ember} on={kind == null} onPress={() => setKind(null)} c={c} />
            {NOTE_KIND_KEYS.map((key, k) =>
              (counts[k] ?? 0) === 0 ? null : (
                <Chip
                  key={key}
                  label={`${t(key)} ${counts[k]}`}
                  tint={noteKindColor(c, k)}
                  on={kind === k}
                  onPress={() => setKind(kind === k ? null : k)}
                  c={c}
                />
              ),
            )}
          </ScrollView>
        ) : null}

        {!allView ? null : list.length === 0 ? (
          <View style={{ marginTop: 40, alignItems: 'center', paddingHorizontal: 44 }}>
            <Ph name="notebook" size={38} color={c.textTertiary} />
            <Text style={[styles.emptyTitle, { color: c.text, marginTop: 16 }]}>
              {t('noteEmptyTitle')}
            </Text>
            <Text style={[styles.emptyBody, { color: c.textTertiary }]}>{t('noteEmptyBody')}</Text>
          </View>
        ) : (
          <GroupedNotes notes={list} c={c} t={t} locale={locale} />
        )}

        <Pressable
          onPress={() => store.getState().openNoteEditor({ exerciseId: scope })}
          style={[styles.add, { borderColor: c.border }]}
        >
          <Text style={[styles.addText, { color: c.accent }]}>+ {t('addNote')}</Text>
        </Pressable>
      </ScrollView>

      {daySheet != null ? (
        <NoteDaySheet day={daySheet} scope={scope} onClose={() => setDaySheet(null)} />
      ) : null}
    </View>
  );
}

function NoteCard({
  note,
  c,
  showDate = false,
}: {
  note: GymNote;
  c: GymColors;
  /** Dart passes showDate: false under a day header, true in a flat list. */
  showDate?: boolean;
}): React.JSX.Element {
  const locale = useLocale();
  const t = useT();
  const color = noteKindColor(c, note.kind);
  const exName = note.exerciseId
    ? localizedExerciseName(note.exerciseId, locale, kExerciseById.get(note.exerciseId)?.name ?? '')
    : '';
  // Dart meta: the day and the exercise, whichever there is, right-aligned.
  const meta = [showDate ? noteDayLabel(note.date, t, locale) : '', exName]
    .filter((x) => x.length > 0)
    .join(' \u00b7 ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={note.title}
      onPress={() => store.getState().openNoteEditor({ id: note.id })}
      style={[styles.card, { backgroundColor: c.bgRaised }]}
    >
      {/* Dart _NoteRail: a 3px stroke round the card in the kind's colour,
          faded out a quarter of the way across, so it reads as a left rail
          that follows the corners. */}
      {/* width/height are explicit: without them the SVG viewport does not
          take the card's size, and the percentage rect spills past it. */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <LinearGradient id={"rail-" + note.id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="0.06" stopColor={color} stopOpacity={1} />
            <Stop offset="0.26" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect
          x={1.5}
          y={1.5}
          width="99%"
          height="99%"
          rx={16.5}
          fill="none"
          stroke={"url(#rail-" + note.id + ")"}
          strokeWidth={3}
        />
      </Svg>

      <View style={styles.cardTop}>
        <View style={[styles.badge, { backgroundColor: withAlpha(color, 0.14) }]}>
          <Ph name={NOTE_KIND_ICON[note.kind] ?? 'notePencil'} size={10} color={color} />
          <Text style={[styles.badgeText, { color }]}>
            {t(NOTE_KIND_KEYS[note.kind] ?? 'noteKindNote').toUpperCase()}
          </Text>
        </View>
        <Text numberOfLines={1} style={[styles.meta, { color: c.textTertiary }]}>
          {meta}
        </Text>
      </View>
      {note.title ? (
        <Text numberOfLines={2} style={[styles.cardTitle, { color: c.text }]}>
          {note.title}
        </Text>
      ) : null}
      {note.body ? (
        <Text numberOfLines={3} style={[styles.cardBody, { color: c.textSecondary }]}>
          {note.body}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Dart noteKindIcon, in kind order. */
const NOTE_KIND_ICON: PhName[] = ['notePencil', 'crosshair', 'checkCircle', 'warning'];

/**
 * Dart `_grouped`: the flat list carries a header per day -- "TODAY" over the
 * full date, with a rule running out to the right -- and the cards under it
 * drop their own date. Without it the list is a wall of cards whose only
 * ordering cue is a small date in the corner of each.
 */
function GroupedNotes({
  notes,
  c,
  t,
  locale,
}: {
  notes: readonly GymNote[];
  c: GymColors;
  t: TFunction;
  locale: string;
}): React.JSX.Element {
  const out: React.JSX.Element[] = [];
  let day = '';
  for (const n of notes) {
    const key = n.date.getFullYear() + '-' + n.date.getMonth() + '-' + n.date.getDate();
    if (key !== day) {
      day = key;
      out.push(
        <View key={'h' + key} style={[styles.dayHead, { marginTop: out.length === 0 ? 0 : 14 }]}>
          <View>
            <Text style={[styles.dayHeadLabel, { color: c.text }]}>
              {noteDayLabel(n.date, t, locale).toUpperCase()}
            </Text>
            <Text style={[styles.dayHeadDate, { color: c.textTertiary }]}>
              {fullDate(n.date, locale)}
            </Text>
          </View>
          <View style={[styles.dayRule, { backgroundColor: c.border }]} />
        </View>,
      );
    }
    out.push(<NoteCard key={n.id} note={n} c={c} />);
  }
  return <>{out}</>;
}

// re-export so other code can map kind → label
export { NoteKind };

/** Dart NoteFilterBar's chip: tinted at 16% when on, outlined otherwise. */
function Chip({ label, tint, on, onPress, c }: { label: string; tint: string; on: boolean; onPress: () => void; c: GymColors }): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: on ? withAlpha(tint, 0.16) : c.bgRaised, borderColor: on ? tint : c.border }]}
    >
      <Text style={[styles.chipText, { color: on ? tint : c.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

function withAlpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return hex;
  return `rgba(${parseInt(m[1] as string, 16)}, ${parseInt(m[2] as string, 16)}, ${parseInt(m[3] as string, 16)}, ${a})`;
}

const styles = StyleSheet.create({
  filterBar: { gap: 8, paddingVertical: 14 },
  viewToggle: { width: 38, height: 38, borderRadius: 19, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  dayRow: { flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 14 },
  dayLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.5 },
  dayDate: { fontSize: 12, fontWeight: '500', marginTop: 3 },
  dayPill: { height: 32, paddingHorizontal: 14, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dayPillText: { fontSize: 12, fontWeight: '700' },
  noneOnDay: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18, paddingVertical: 26, paddingHorizontal: 20 },
  noneText: { flex: 1, fontSize: 13, fontWeight: '500', lineHeight: 18.2 },
  chip: { height: 38, paddingHorizontal: 13, borderRadius: 100, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 12.5, fontWeight: '600' },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptyBody: { fontSize: 13, lineHeight: 20, marginTop: 6, textAlign: 'center' },
  // Dart NoteCard: radius 18, padding 17/13/14/14, 10 between cards.
  card: { borderRadius: 18, overflow: 'hidden', paddingLeft: 17, paddingRight: 14, paddingTop: 13, paddingBottom: 14, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  badgeText: { fontSize: 9.5, fontWeight: '600', letterSpacing: 1 },
  meta: { flex: 1, textAlign: 'right', fontSize: 11.5, fontWeight: '500' },
  cardTitle: { fontSize: 15, fontWeight: '600', lineHeight: 19.5, marginTop: 9 },
  cardBody: { fontSize: 13, fontWeight: '500', lineHeight: 18.2, marginTop: 4 },
  dayHead: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12, gap: 12 },
  dayHeadLabel: { fontSize: 12.5, fontWeight: '700', letterSpacing: 0.4 },
  dayHeadDate: { fontSize: 11.5, fontWeight: '500', marginTop: 3 },
  dayRule: { flex: 1, height: 1, marginBottom: 6 },
  add: { marginTop: 18, height: 48, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  addText: { fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
});
