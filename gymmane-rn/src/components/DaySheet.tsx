import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT, useLocale } from '../i18n/useT';
import { fullDate } from '../utils/dates';
import { durationLabel } from '../utils/num';
import { Units } from '../utils/units';
import { SessionNamePill } from '../features/session/SessionNamePill';
import { daySummary } from '../stats/stats';
import { localizedExerciseName } from '../catalog/catalogI18n';
import { SessionEditSheet } from './SessionEditSheet';
import { Ph } from '../icons/Ph';
import type { LoggedSession } from '../models/workout';

/** What you did on one day, shown when a heatmap cell is tapped. */
export function DaySheet({ day, onClose }: { day: Date; onClose: () => void }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  useStore((s) => s.sessionRev); // the editor mutates sessions in place
  const [editing, setEditing] = useState<LoggedSession | null>(null);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  if (data == null) return null;

  const units = new Units(data.settings);
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const isFuture = day.getTime() > midnight.getTime();
  const onDay = data.collections.sessions.filter(
    (x) =>
      x.date.getFullYear() === day.getFullYear() &&
      x.date.getMonth() === day.getMonth() &&
      x.date.getDate() === day.getDate(),
  );
  const s = daySummary(data.collections.sessions, day, (id, fallback) =>
    localizedExerciseName(id, locale, fallback),
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 20 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>{fullDate(day, locale)}</Text>

        {s == null ? (
          <Text style={[styles.empty, { color: c.textTertiary }]}>{t('restDay')}</Text>
        ) : (
          <>
            <View style={styles.stats}>
              <Stat c={c} label={t('allTimeSets')} value={String(s.sets)} />
              <Stat c={c} label={t('volume')} value={units.volumeLabel(s.volume)} />
              <Stat c={c} label={t('allTimeTime')} value={durationLabel(s.durationSec)} />
            </View>
            {/* Dart's day sheet is an editor: tapping a workout opens it. */}
            {onDay.map((logged, i) => (
              <View key={`wrap-${i}`}>
              {/* Dart's day sheet names the workout above its exercises. */}
              <SessionNamePill session={logged} />
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={t('editEntry')}
                onPress={() => setEditing(logged)}
                style={styles.workoutRow}
              >
                <View style={{ flex: 1 }}>
                  {logged.exercises.map((ex, j) => (
                    <Text
                      key={j}
                      numberOfLines={1}
                      style={[styles.name, { color: c.textSecondary }]}
                    >
                      {localizedExerciseName(ex.id, locale, ex.name)}
                    </Text>
                  ))}
                </View>
                <Ph name="caretRight" size={15} color={c.textTertiary} />
              </Pressable>
              </View>
            ))}
          </>
        )}

        {/* Dart: log a workout for a day gone by, when none is running. */}
        {data.collections.live == null && !isFuture ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('logWorkoutAction')}
            onPress={() => {
              // Dart pops this sheet and opens the start sheet as its own
              // route. Closing one RN Modal while opening another in the same
              // tick loses the new one, so the start sheet (which lives at
              // the shell) opens over this one and this closes after it.
              store.getState().openStartSheet(day);
            }}
            style={[styles.logBtn, { borderColor: c.border }]}
          >
            <Ph name="plus" size={15} color={c.text} />
            <Text style={[styles.logText, { color: c.text }]}>{t('logWorkoutAction')}</Text>
          </Pressable>
        ) : null}
      </View>

      {editing != null ? (
        <SessionEditSheet session={editing} onClose={() => setEditing(null)} />
      ) : null}
    </Modal>
  );
}

function Stat({
  c,
  label,
  value,
}: {
  c: ReturnType<typeof useTheme>;
  label: string;
  value: string;
}): React.JSX.Element {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[styles.statLabel, { color: c.textTertiary }]}>{label}</Text>
      <Text style={[styles.statValue, { color: c.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 46,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 14,
  },
  logText: { fontSize: 14, fontWeight: '700' },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '800' },
  empty: { fontSize: 13.5, fontWeight: '600', paddingVertical: 24, textAlign: 'center' },
  stats: { flexDirection: 'row', marginTop: 16, marginBottom: 6 },
  statLabel: { fontSize: 9.5, fontWeight: '700', letterSpacing: 1 },
  statValue: { fontSize: 20, fontWeight: '800', marginTop: 3 },
  name: { fontSize: 13, fontWeight: '600', paddingVertical: 5 },
  workoutRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
});
