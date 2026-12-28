import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, useLocale } from '../../i18n/useT';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { allExercises } from '../../catalog/library';
import { routineTitle } from '../../state/routineLogic';
import { ExerciseArt } from '../../components/ExerciseArt';
import { ExercisePreview } from '../../components/ExercisePreview';
import { showToast } from '../../components/Toast';
import { Ph } from '../../icons/Ph';

/**
 * Port of _levelUpCard in lib/screens/session_screen.dart: after two
 * workouts clearing the same rep target, the finish screen offers the next
 * step up — swapping it into the routine when it came from one, with Not now
 * and Keep this one underneath.
 */
export function LevelUpCard(): React.JSX.Element | null {
  const level = useStore((s) => s.levelUp);
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [preview, setPreview] = useState(false);
  if (level == null || data == null) return null;

  const all = allExercises(data);
  const from = all.find((e) => e.id === level.from);
  const to = all.find((e) => e.id === level.to);
  if (from == null || to == null) return null;

  const inRoutine = store.getState().levelUpInRoutine();
  const toName = localizedExerciseName(to.id, locale, to.name);
  const lastRoutineId = data.collections.sessions[data.collections.sessions.length - 1]?.routineId ?? '';
  const routine = data.collections.routines.find((r) => r.id === lastRoutineId) ?? null;

  const link = (label: string, onPress: () => void): React.JSX.Element => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.link}
    >
      <Text style={[styles.linkText, { color: c.textSecondary }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
      <View style={{ flexDirection: 'row' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('levelUpSee')}
          onPress={() => setPreview(true)}
        >
          <ExerciseArt slug={to.art} size={64} radius={14} />
        </Pressable>
        <View style={{ width: 14 }} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ph name="trendUp" weight="bold" size={13} color={c.sage} />
            <View style={{ width: 6 }} />
            <Text style={[styles.kicker, { color: c.sage }]}>{t('levelUpKicker')}</Text>
          </View>
          <View style={{ height: 4 }} />
          <Text numberOfLines={2} style={[styles.name, { color: c.text }]}>
            {toName}
          </Text>
          <View style={{ height: 3 }} />
          <Text style={[styles.body, { color: c.textSecondary }]}>
            {t('levelUpBody', {
              reps: level.reps,
              name: localizedExerciseName(from.id, locale, from.name),
            })}
          </Text>
        </View>
      </View>

      <View style={{ height: 12 }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          inRoutine && routine != null
            ? t('levelUpSwap', { routine: routineTitle(routine, t('newRoutineName')) })
            : t('levelUpSee')
        }
        onPress={() => {
          if (!inRoutine) {
            setPreview(true);
            return;
          }
          const name = store.getState().levelUpSwap();
          if (name == null) return;
          showToast({
            title: t('levelUpSwapped', { name: toName, routine: name }),
            icon: 'checkCircle',
            accent: 'sage',
          });
        }}
        style={[styles.action, { backgroundColor: c.sageSoft }]}
      >
        <Text numberOfLines={1} style={[styles.actionText, { color: c.sage }]}>
          {inRoutine && routine != null
            ? t('levelUpSwap', { routine: routineTitle(routine, t('newRoutineName')) })
            : t('levelUpSee')}
        </Text>
      </Pressable>

      <View style={{ height: 2 }} />
      <View style={styles.links}>
        {link(t('levelUpLater'), () => store.getState().levelUpLater())}
        <Text style={[styles.dot, { color: c.textTertiary }]}>·</Text>
        {link(t('levelUpStay'), () => {
          const undo = store.getState().levelUpStay();
          if (undo == null) return;
          showToast({
            title: t('levelUpStayed'),
            icon: 'bellSlash',
            accent: 'accent',
            action: t('undo'),
            onPress: undo,
            durationMs: 3600,
          });
        })}
      </View>

      {preview ? <ExercisePreview exercise={to} onClose={() => setPreview(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 8,
    marginTop: 16,
  },
  kicker: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.3 },
  name: { fontSize: 17, fontWeight: '800' },
  body: { fontSize: 12.5, fontWeight: '500', lineHeight: 17 },
  action: { height: 46, borderRadius: 100, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 14, fontWeight: '700' },
  links: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  link: { paddingHorizontal: 6, paddingVertical: 8 },
  linkText: { fontSize: 13, fontWeight: '600' },
  dot: { fontSize: 13 },
});
