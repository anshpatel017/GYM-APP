import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { showToast } from '../../components/Toast';
import { RoutineFolder } from '../../components/RoutineFolder';
import { useTheme } from '../../theme/ThemeProvider';
import { routinesByLastDone } from '../../state/routineLogic';
import type { Routine } from '../../models/workout';
import { useT, useLocale } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';
import { TemplatesSheet } from './TemplatesSheet';
import { PlanImportSheet } from './PlanImportSheet';
import { Ic, SvgPathIcon } from '../../icons/Ic';
import { routineGroups, routinesOn, routineTitle } from '../../state/routineLogic';
import { dateForWeekday } from '../../stats/stats';
import { weekdayName, weekdayShort } from '../../utils/dates';
import { PrimaryButton, RoundAction, ScreenHeader } from '../../components/kit';
import { DayPlanSheet } from './DayPlanSheet';
import { RoutineMenuSheet } from './RoutineMenuSheet';
import { ShareRoutinesSheet } from './ShareRoutinesSheet';
import { GroupMenuSheet } from './GroupMenuSheet';


/** Dart weekdayAt: the Dart weekday (1..7) in column i of the week. */
function dartWeekdayAt(weekStartDay: number, i: number): number {
  return ((weekStartDay - 1 + i) % 7) + 1;
}

/** Dart DateTime.weekday: Monday is 1, Sunday is 7. */
function dartWeekdayOf(d: Date): number {
  return d.getDay() === 0 ? 7 : d.getDay();
}

/** Dart GhostButton: an outlined row with an icon and a label. */
function GhostRow({
  c,
  icon,
  label,
  onPress,
}: {
  c: ReturnType<typeof useTheme>;
  icon: 'stack' | 'downloadSimple' | 'sparkle';
  label: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.ghost, { borderColor: c.border }]}
    >
      <Ph name={icon} size={16} color={c.text} />
      <Text style={[styles.ghostText, { color: c.text }]}>{label}</Text>
    </Pressable>
  );
}

export function RoutinesScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const [templates, setTemplates] = useState(false);
  const [importing, setImporting] = useState(false);
  const [picking, setPicking] = useState<number | null>(null);
  const [groupMenu, setGroupMenu] = useState<string | null>(null);
  const [routineMenu, setRoutineMenu] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const locale = useLocale();
  if (data == null) return null;

  const routines = routinesByLastDone(data.collections.routines, data.collections.sessions);
  const groups = routineGroups(data);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 12 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        {/* Dart ScreenHeader(titleSize: 22) with import, and share once there
            is something to share. */}
        <ScreenHeader
          title={t('routines')}
          titleSize={22}
          onBack={() => store.getState().goHome()}
          backLabel={t('back')}
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <RoundAction
                onPress={() => setImporting(true)}
                label={t('importRoutines')}
                size={36}
              >
                <Ph name="downloadSimple" size={17} color={c.text} />
              </RoundAction>
              {/* Dart only offers it once there is a routine to send. */}
              {routines.length > 0 ? (
                <>
                  <View style={{ width: 8 }} />
                  <RoundAction onPress={() => setSharing(true)} label={t('shareWeek')} size={36}>
                    <Ph name="shareNetwork" size={17} color={c.text} />
                  </RoundAction>
                </>
              ) : null}
            </View>
          }
        />

        <View style={{ height: 22 }} />
        <Text style={[styles.sectionLabel, { color: c.textSecondary }]}>{t('weeklyPlan')}</Text>
        <View style={{ height: 10 }} />

        {/* Dart _dayRow: seven rows in one card, each tapped to assign. */}
        <View style={[styles.weekCard, { backgroundColor: c.bgRaised }]}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const wd = dartWeekdayAt(data.settings.weekStartDay, i);
            const day = dateForWeekday(data.settings.weekStartDay, i);
            const assigned = routinesOn(data, day);
            const isToday = dartWeekdayOf(new Date()) === wd;
            return (
              <Pressable
                key={wd}
                accessibilityRole="button"
                accessibilityLabel={weekdayName(wd, locale)}
                onPress={() => setPicking(wd)}
                style={styles.dayRow}
              >
                <Text style={[styles.dayName, { color: isToday ? c.ember : c.text }]}>
                  {weekdayShort(wd, locale)}
                </Text>
                <View style={{ width: 14 }} />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.dayValue,
                    { color: assigned.length > 0 ? c.text : c.textTertiary, flex: 1 },
                  ]}
                >
                  {assigned.length === 0
                    ? t('restDayShort')
                    : assigned.map((r) => routineTitle(r, t('newRoutineName'))).join(' + ')}
                </Text>
                <View style={{ width: 8 }} />
                <SvgPathIcon paths={Ic.chevronRight} size={14} color={c.textTertiary} />
              </Pressable>
            );
          })}
        </View>

        <View style={{ height: 26 }} />
        <Text style={[styles.sectionLabel, { color: c.textSecondary }]}>{t('yourRoutines')}</Text>
        <View style={{ height: 10 }} />

        {routines.length === 0 ? (
          <Text style={[styles.empty, { color: c.textSecondary }]}>{t('noRoutines')}</Text>
        ) : (
          <>
            {/* Dart: grouped routines come first under a folder header, loose ones after. */}
            {groups.map((g) => {
              const inGroup = routines.filter((r) => r.group === g);
              if (inGroup.length === 0) return null;
              return (
                <View key={g}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={g}
                    onPress={() => setGroupMenu(g)}
                    style={styles.groupHeader}
                  >
                    <Ph name="folderSimple" size={15} color={c.brass} />
                    <Text numberOfLines={1} style={[styles.groupName, { color: c.text }]}>
                      {g}
                    </Text>
                    <Text style={[styles.groupCount, { color: c.textTertiary }]}>{inGroup.length}</Text>
                    <Ph name="dotsThree" weight="bold" size={18} color={c.textTertiary} />
                  </Pressable>
                  <FolderGrid routines={inGroup} onMenu={setRoutineMenu} />
                  <View style={{ height: 10 }} />
                </View>
              );
            })}
            <FolderGrid routines={routines.filter((r) => r.group === '')} onMenu={setRoutineMenu} />
          </>
        )}

        <View style={{ height: 16 }} />
        <PrimaryButton label={t('newRoutine')} onPress={() => store.getState().newRoutine()} />
        <View style={{ height: 10 }} />
        <GhostRow
          c={c}
          icon="stack"
          label={t('templates')}
          onPress={() => setTemplates(true)}
        />
        <View style={{ height: 10 }} />
        <GhostRow
          c={c}
          icon="downloadSimple"
          label={t('importRoutines')}
          onPress={() => setImporting(true)}
        />
        <View style={{ height: 10 }} />
        <GhostRow
          c={c}
          icon="sparkle"
          label={t('aiRoutine')}
          onPress={() => store.getState().goAiPlan()}
        />
      </ScrollView>

      {/* Dart _pickRoutine: choose which routine this weekday runs. */}
      {picking != null ? (
        <DayPlanSheet weekday={picking} onClose={() => setPicking(null)} />
      ) : null}

      {/* Dart showRoutineMenu: edit, start, share, duplicate or delete. */}
      {routineMenu != null ? (
        <RoutineMenuSheet routineId={routineMenu} onClose={() => setRoutineMenu(null)} />
      ) : null}

      {/* Dart _shareMenu: the whole week, or one routine. */}
      {sharing ? <ShareRoutinesSheet onClose={() => setSharing(false)} /> : null}

      {/* Dart _groupMenu: rename the folder, ungroup it, or delete it. */}
      {groupMenu != null ? (
        <GroupMenuSheet name={groupMenu} onClose={() => setGroupMenu(null)} />
      ) : null}

      {importing ? (
        <PlanImportSheet
          onClose={() => setImporting(false)}
          onImported={(routines, added) =>
            // Dart plan_import_sheet: a tick in sage, or a warning when the
            // paste held nothing GymMane could read.
            showToast(
              routines > 0
                ? {
                    title: t('routinesAdded', { n: routines }),
                    subtitle: t('exerciseCount', { n: added }),
                    icon: 'checkCircle',
                    iconWeight: 'fill',
                    accent: 'sage',
                  }
                : { title: t('nothingToImport'), icon: 'warningCircle', iconWeight: 'fill', accent: 'warn' },
            )
          }
        />
      ) : null}

      {templates ? (
        <TemplatesSheet
          onClose={() => setTemplates(false)}
          onApplied={(made, name) =>
            showToast({
              title: t('templateAdded', { n: made }),
              subtitle: name,
              icon: 'stack',
              iconWeight: 'fill',
              accent: 'sage',
            })
          }
        />
      ) : null}
    </View>
  );
}

/** Dart _folders: the routines laid out two to a row. */
function FolderGrid({
  routines,
  onMenu,
}: {
  routines: Routine[];
  onMenu: (id: string) => void;
}): React.JSX.Element {
  return (
    <View style={styles.grid}>
      {routines.map((r) => (
        <View key={r.id} style={styles.gridCell}>
          {/* Dart showRoutineMenu — not the editor, which is only one of its
              five options. */}
          <RoutineFolder routine={r} onMenu={() => onMenu(r.id)} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  weekCard: { borderRadius: 20, paddingHorizontal: 4, paddingVertical: 4 },
  dayRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  dayName: { fontSize: 14, fontWeight: '600' },
  dayValue: { fontSize: 14, fontWeight: '500', textAlign: 'right' },
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 50,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ghostText: { fontSize: 14, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 4 },
  gridCell: { width: '47%', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  back: { fontSize: 15, fontWeight: '700', width: 70 },
  title: { fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  new: { fontSize: 15, fontWeight: '700', width: 70, textAlign: 'right' },
  sectionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  week: { flexDirection: 'row', gap: 6, marginTop: 10 },
  day: { flex: 1, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center' },
  dayLabel: { fontSize: 10, fontWeight: '700' },
  dayRoutine: { fontSize: 10, fontWeight: '600', marginTop: 4 },
  aiRow: { marginTop: 20, height: 48, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4, paddingBottom: 8, paddingLeft: 4 },
  groupName: { fontSize: 13, fontWeight: '700', letterSpacing: 1, flex: 1 },
  groupCount: { fontSize: 12, fontWeight: '500' },
  aiText: { fontSize: 13, fontWeight: '700' },
  empty: { fontSize: 14, marginTop: 12, lineHeight: 20 },
});
