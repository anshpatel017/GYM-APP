import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { allExercises } from '../../catalog/library';
import { elapsedLabel } from '../../state/sessionLogic';
import { ExerciseArt } from '../../components/ExerciseArt';
import { Ic, SvgPathIcon } from '../../icons/Ic';
import { Ph } from '../../icons/Ph';
import { titleCase } from '../../utils/format';

/**
 * Port of showSessionOverview in lib/screens/session_screen.dart: every
 * exercise in the workout, how far through each one is, and a tap to jump.
 * Dart also drags to reorder here; RN's reorder is the recorded D6
 * difference, so the rows move with the arrows instead.
 */
export function SessionOverviewSheet({ onClose }: { onClose: () => void }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  useStore((s) => s.sessionRev);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const live = data?.collections.live;
  if (data == null || live == null || live.complete) return null;

  const elapsed = elapsedLabel(store.getState().sessionElapsedSec());

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ height: 18 }} />
        <Text style={[styles.title, { color: c.text }]}>{titleCase(t('workoutOverview'))}</Text>
        <View style={{ height: 4 }} />
        <Text style={[styles.sub, { color: c.textSecondary }]}>
          {`${t('exerciseCount', { n: live.exercises.length })} · ${elapsed}`}
        </Text>
        <View style={{ height: 16 }} />

        <ScrollView style={{ maxHeight: 460 }}>
          {live.exercises.map((e, i) => {
            const def = allExercises(data).find((x) => x.id === e.id) ?? null;
            const done = e.sets.filter((st) => st.done).length;
            const all = e.sets.length > 0 && done === e.sets.length;
            const current = i === live.currentIndex;
            const linked = e.linkedNext || (i > 0 && (live.exercises[i - 1]?.linkedNext ?? false));
            return (
              <View
                key={`${e.id}-${i}`}
                style={[
                  styles.row,
                  {
                    backgroundColor: current ? c.bgRaised2 : 'transparent',
                    borderColor: current ? c.ember : c.border,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={localizedExerciseName(e.id, locale, e.name)}
                  onPress={() => {
                    store.getState().goToExercise(i);
                    onClose();
                  }}
                  style={styles.rowBody}
                >
                  <View
                    style={[
                      styles.seat,
                      { backgroundColor: all ? c.sage : current ? c.ember : c.bgRaised2 },
                    ]}
                  >
                    {all ? (
                      <SvgPathIcon paths={Ic.checkBold} size={12} color="#ffffff" />
                    ) : (
                      <Text style={[styles.seatText, { color: current ? c.onEmber : c.textSecondary }]}>
                        {i + 1}
                      </Text>
                    )}
                  </View>
                  <View style={{ width: 10 }} />
                  {def != null ? (
                    <>
                      <ExerciseArt slug={def.art} size={40} radius={10} bordered={false} />
                      <View style={{ width: 10 }} />
                    </>
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>
                      {localizedExerciseName(e.id, locale, e.name)}
                    </Text>
                    <View style={{ height: 2 }} />
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={[styles.meta, { color: all ? c.sage : c.textSecondary }]}>
                        {t('setsDoneOf', { done, total: e.sets.length })}
                      </Text>
                      {current ? (
                        <>
                          <Text style={[styles.meta, { color: c.textTertiary }]}>{' · '}</Text>
                          <Text style={[styles.now, { color: c.ember }]}>{t('nowLabel')}</Text>
                        </>
                      ) : null}
                      {linked ? (
                        <>
                          <View style={{ width: 6 }} />
                          <Ph name="link" size={11} color={c.brass} />
                        </>
                      ) : null}
                    </View>
                  </View>
                </Pressable>

                {/* Dart drags these rows; RN moves them with the arrows (D6). */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`move up ${localizedExerciseName(e.id, locale, e.name)}`}
                  disabled={i === 0}
                  onPress={() => store.getState().reorderSessionExercise(i, i - 1)}
                  hitSlop={4}
                  style={styles.arrow}
                >
                  <Ph name="arrowUp" weight="bold" size={13} color={i === 0 ? c.border : c.textSecondary} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`move down ${localizedExerciseName(e.id, locale, e.name)}`}
                  disabled={i === live.exercises.length - 1}
                  onPress={() => store.getState().reorderSessionExercise(i, i + 2)}
                  hitSlop={4}
                  style={styles.arrow}
                >
                  <Ph
                    name="arrowUp"
                    weight="bold"
                    size={13}
                    color={i === live.exercises.length - 1 ? c.border : c.textSecondary}
                    style={{ transform: [{ rotate: '180deg' }] }}
                  />
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingRight: 4,
  },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingVertical: 8 },
  seat: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  seatText: { fontSize: 11.5, fontWeight: '700' },
  name: { fontSize: 14, fontWeight: '600' },
  meta: { fontSize: 11.5, fontWeight: '500' },
  now: { fontSize: 11.5, fontWeight: '700' },
  arrow: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
});
