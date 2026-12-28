import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { sentenceCase } from '../../utils/format';
import { showToast } from '../../components/Toast';
import { ExercisePreview } from '../../components/ExercisePreview';
import type { Exercise } from '../../models/exercise';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { routineSets } from '../../state/routineLogic';
import { filteredExercises } from '../../catalog/library';
import { kExerciseById } from '../../catalog/exercises';
import type { Routine } from '../../models/workout';
import { useT, useLocale } from '../../i18n/useT';
import { localizedExerciseName } from '../../catalog/catalogI18n';
import { Ph } from '../../icons/Ph';
import { PlanSheet, usePlanSheet } from './PlanSheet';
import { GroupPickSheet } from './GroupPickSheet';
import { folderHue, kFolderHues, routineTitle } from '../../state/routineLogic';
import { exportPlanJson, planFileName } from '../../services/planExport';
import { downloadBytes } from '../../platform/backupFiles';
import { PlannedSet, SetKind } from '../../models/workout';
import { Ic, SvgPathIcon } from '../../icons/Ic';

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']; // weekday 1..7

export function RoutineEditScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const id = useStore((s) => s.activeRoutineId);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [picking, setPicking] = useState(false);
  const planEditor = usePlanSheet();
  const [grouping, setGrouping] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<Exercise | null>(null);
  const [name, setName] = useState('');
  const [nameInit, setNameInit] = useState<string | null>(null);

  const routine = data?.collections.routines.find((r) => r.id === id) ?? null;
  // seed the local name once per routine
  if (routine != null && nameInit !== routine.id) {
    setNameInit(routine.id);
    setName(routine.name);
  }

  const pickList = useMemo(
    () => (data == null || !picking ? [] : filteredExercises(data, { query })),
    [data, picking, query],
  );

  if (data == null || routine == null) return null;
  const plan = data.settings.weeklyPlan;

  if (picking) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 12 }}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: c.text }]}>ADD EXERCISES</Text>
          <Pressable onPress={() => setPicking(false)} hitSlop={10}>
            <Text style={[styles.action, { color: c.accent }]}>{sentenceCase(t('done'))}</Text>
          </Pressable>
        </View>
        <View style={{ paddingHorizontal: 18, marginTop: 10 }}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('searchExercises')}
            placeholderTextColor={c.textTertiary}
            style={[styles.search, { backgroundColor: c.bgRaised, borderColor: c.border, color: c.text }]}
          />
        </View>
        <FlatList
          data={pickList}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={16}
          renderItem={({ item }) => {
            const on = routine.exerciseIds.includes(item.id);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={localizedExerciseName(item.id, locale, item.name)}
                onPress={() => store.getState().toggleRoutineExercise(routine.id, item.id)}
                // Dart: a long press on the pick row opens the preview.
                onLongPress={() => setPreview(item)}
                style={[styles.pickRow, { borderBottomColor: c.border }]}
              >
                <Text style={[styles.pickName, { color: c.text }]}>{localizedExerciseName(item.id, locale, item.name)}</Text>
                <View style={[styles.check, { borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accent : 'transparent' }]}>
                  {on ? <Ph name="check" weight="bold" size={14} color={c.bg} /> : null}
                </View>
              </Pressable>
            );
          }}
        />
        {preview != null ? (
          <ExercisePreview exercise={preview} suggestions onClose={() => setPreview(null)} />
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 12 }}>
      <View style={styles.header}>
        <Pressable onPress={() => store.getState().closeRoutineEdit()} hitSlop={10}>
          <SvgPathIcon paths={Ic.chevronLeft} size={16} color={c.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('shareRoutine')}
          onPress={() => {
            const json = exportPlanJson(data, [routine], true, t('newRoutineName'));
            const fileName = planFileName(routineTitle(routine, t('newRoutineName')));
            void downloadBytes(fileName, new TextEncoder().encode(json), 'application/json').then(
              (ok) => setShared(ok ? fileName : null),
            );
          }}
          hitSlop={10}
          style={{ marginRight: 14 }}
        >
          <Ph name="shareNetwork" size={17} color={c.text} />
        </Pressable>
        <Pressable
          onPress={() => {
            store.getState().deleteRoutine(routine.id);
            store.getState().closeRoutineEdit();
          }}
          hitSlop={10}
        >
          <Text style={[styles.action, { color: c.danger }]}>{t('delete')}</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 140 }}>
        <TextInput
          value={name}
          onChangeText={(v) => {
            setName(v);
            store.getState().renameRoutine(routine.id, v);
          }}
          placeholder={t('routineName')}
          placeholderTextColor={c.textTertiary}
          style={[styles.nameInput, { color: c.text, borderBottomColor: c.border }]}
        />

        <View style={styles.colors}>
          {kFolderHues.map((hue, i) => {
            const on = hue === folderHue(routine);
            return (
              <Pressable
                key={hue}
                accessibilityRole="button"
                accessibilityLabel={`colour ${i + 1}`}
                accessibilityState={{ selected: on }}
                onPress={() => store.getState().setRoutineColor(routine.id, i)}
                style={[styles.colorRing, { borderColor: on ? c.text : 'transparent', padding: on ? 4 : 0 }]}
              >
                <View style={[styles.colorDot, { backgroundColor: hue }]} />
              </Pressable>
            );
          })}
        </View>

        {/* Dart's group row: which folder this routine sits in. Without it
            `setRoutineGroup` had no caller, so a folder could only ever come
            from a template or an import. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('routineGroup')}
          onPress={() => setGrouping(true)}
          style={[styles.groupRow, { backgroundColor: c.bgRaised }]}
        >
          <Ph name="folderSimple" size={16} color={routine.group === '' ? c.textTertiary : c.brass} />
          <Text style={[styles.groupLabel, { color: c.text, flex: 1 }]}>{t('routineGroup')}</Text>
          <Text numberOfLines={1} style={[styles.groupValue, { color: c.textSecondary }]}>
            {routine.group === '' ? t('noGroup') : routine.group}
          </Text>
          <Ph name="caretRight" size={14} color={c.textTertiary} />
        </Pressable>

        <Text style={[styles.sectionLabel, { color: c.textTertiary, marginTop: 20 }]}>{t('schedule')}</Text>
        <View style={styles.week}>
          {DAY_LABELS.map((label, i) => {
            const wd = i + 1;
            const on = plan[wd] === routine.id;
            return (
              <Pressable
                key={wd}
                onPress={() => store.getState().togglePlanDay(wd, routine.id)}
                style={[styles.day, { borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accent : c.bgRaised }]}
              >
                <Text style={[styles.dayLabel, { color: on ? c.bg : c.textSecondary }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionLabel, { color: c.textTertiary, marginTop: 24 }]}>
          EXERCISES · {routine.exerciseIds.length}
        </Text>
        {routine.exerciseIds.length === 0 ? (
          <Text style={[styles.empty, { color: c.textTertiary }]}>{t('addFromList')}</Text>
        ) : (
          routine.exerciseIds.map((exId) => (
            <ExRow key={exId} routine={routine} exId={exId} c={c} onPlan={planEditor.open} />
          ))
        )}

        <Pressable onPress={() => setPicking(true)} style={[styles.add, { borderColor: c.border }]}>
          <Text style={[styles.addText, { color: c.accent }]}>+ ADD EXERCISES</Text>
        </Pressable>

        {shared != null ? (
          <Text style={[styles.sharedNote, { color: c.sage }]}>{shared}</Text>
        ) : null}

        {routine.exerciseIds.length > 0 ? (
          <Pressable
            onPress={() => store.getState().startRoutineSession(routine.id)}
            style={[styles.start, { backgroundColor: c.accent }]}
          >
            <Text style={[styles.startText, { color: c.bg }]}>{t('startWorkout')}</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {grouping ? (
        <GroupPickSheet routineId={routine.id} onClose={() => setGrouping(false)} />
      ) : null}

      {planEditor.sheet != null ? (
        <PlanSheet
          routineId={routine.id}
          exerciseId={planEditor.sheet.exId}
          exerciseName={planEditor.sheet.name}
          onClose={planEditor.close}
        />
      ) : null}
    </View>
  );
}

/** "3 x 8 @ 60" style one-liner for a planned exercise. */
function planSummary(sets: PlannedSet[]): string {
  const working = sets.filter((p) => p.kind !== SetKind.warmup);
  const warm = sets.length - working.length;
  const reps = working[0]?.reps;
  const same = reps != null && working.every((p) => p.reps === reps);
  const head = same ? `${working.length}×${reps}` : `${working.length} sets`;
  return warm > 0 ? `${head} · +${warm} warm-up` : head;
}

function ExRow({
  routine,
  exId,
  c,
  onPlan,
}: {
  routine: Routine;
  exId: string;
  c: GymColors;
  onPlan: (exId: string, name: string) => void;
}): React.JSX.Element {
  const locale = useLocale();
  const t = useT();
  const idx = routine.exerciseIds.indexOf(exId);
  const last = idx === routine.exerciseIds.length - 1;
  const linked = routine.chained.has(exId);
  const raw = kExerciseById.get(exId)?.name ?? exId;
  const name = localizedExerciseName(exId, locale, raw);
  const sets = routineSets(routine, exId);
  const planned = (routine.plan[exId] ?? []).length > 0;
  return (
    <View style={[styles.exRow, { borderBottomColor: c.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        onPress={() => onPlan(exId, raw)}
        style={{ flex: 1 }}
      >
        <Text style={[styles.exName, { color: c.text }]} numberOfLines={1}>
          {name}
        </Text>
        {planned ? (
          <Text style={[styles.planBadge, { color: c.brass }]} numberOfLines={1}>
            {planSummary(routine.plan[exId] ?? [])}
          </Text>
        ) : null}
      </Pressable>
      <View style={styles.stepper}>
        <Pressable onPress={() => store.getState().bumpRoutineSets(routine.id, exId, -1)} hitSlop={6} style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}>
          <Ph name="minus" weight="bold" size={15} color={c.text} />
        </Pressable>
        <Text style={[styles.stepVal, { color: c.text }]}>{sets}</Text>
        <Pressable onPress={() => store.getState().bumpRoutineSets(routine.id, exId, 1)} hitSlop={6} style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}>
          <Ph name="plus" weight="bold" size={15} color={c.text} />
        </Pressable>
      </View>
      <View style={styles.moveCol}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`move up ${name}`}
          disabled={idx === 0}
          onPress={() => store.getState().reorderRoutineExercise(routine.id, idx, idx - 1)}
          hitSlop={4}
          style={styles.moveBtn}
        >
          <Ph name="arrowUp" weight="bold" size={12} color={idx === 0 ? c.border : c.textTertiary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`move down ${name}`}
          disabled={last}
          onPress={() => store.getState().reorderRoutineExercise(routine.id, idx, idx + 2)}
          hitSlop={4}
          style={styles.moveBtn}
        >
          <Ph name="arrowUp" weight="bold" size={12} color={last ? c.border : c.textTertiary} style={{ transform: [{ rotate: '180deg' }] }} />
        </Pressable>
      </View>
      {last ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('supersetLink')}
          accessibilityState={{ selected: linked }}
          onPress={() => {
            store.getState().toggleChain(routine.id, exId);
            // Dart explains the superset the first time you make one.
            if (!linked) {
              showToast({
                title: t('superset'),
                subtitle: t('supersetHint'),
                icon: 'link',
                iconWeight: 'fill',
                accent: 'brass',
              });
            }
          }}
          style={styles.link}
        >
          <Ph name="link" weight={linked ? 'fill' : 'regular'} size={17} color={linked ? c.ember : c.textTertiary} />
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('removeFromRoutine')}
        onPress={() => {
          store.getState().toggleRoutineExercise(routine.id, exId);
          showToast({
            title: t('removedFromRoutine'),
            icon: 'trash',
            iconWeight: 'fill',
            accent: 'warn',
            action: t('undo'),
            onPress: () => store.getState().toggleRoutineExercise(routine.id, exId),
          });
        }}
        hitSlop={8}
        style={{ marginLeft: 12 }}
      >
        <Ph name="x" size={17} color={c.textTertiary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  action: { fontSize: 15, fontWeight: '700' },
  title: { fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  search: { height: 44, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, fontSize: 15 },
  nameInput: { fontSize: 24, fontWeight: '800', marginTop: 10, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  sectionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  week: { flexDirection: 'row', gap: 8, marginTop: 10 },
  day: { width: 38, height: 38, borderRadius: 19, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  dayLabel: { fontSize: 14, fontWeight: '800' },
  empty: { fontSize: 14, marginTop: 10, lineHeight: 20 },
  exRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  exName: { fontSize: 15, fontWeight: '600' },
  planBadge: { fontSize: 11.5, fontWeight: '600', marginTop: 3 },
  link: { width: 38, height: 44, alignItems: 'center', justifyContent: 'center' },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 20,
  },
  groupLabel: { fontSize: 14.5, fontWeight: '500' },
  groupValue: { fontSize: 13, fontWeight: '600', maxWidth: 140 },
  sharedNote: { fontSize: 12.5, fontWeight: '700', marginTop: 14, textAlign: 'center' },
  colors: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 },
  colorRing: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  colorDot: { flex: 1, aspectRatio: 1, borderRadius: 20, alignSelf: 'stretch' },
  moveCol: { width: 22, alignItems: 'center', justifyContent: 'center' },
  moveBtn: { paddingVertical: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  stepSign: { fontSize: 17, fontWeight: '800' },
  stepVal: { fontSize: 15, fontWeight: '700', minWidth: 24, textAlign: 'center' },
  add: { marginTop: 18, height: 46, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  addText: { fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
  start: { marginTop: 18, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  startText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
  pickRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  pickName: { fontSize: 15, fontWeight: '600', flex: 1 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
