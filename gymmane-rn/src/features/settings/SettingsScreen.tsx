import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { ConfirmSheet, ScreenHeader } from '../../components/kit';
import { StravaSheet } from './StravaSheet';
import { AlarmSoundSheet } from './AlarmSoundSheet';
import { ImportAppSheet, openLink } from './ImportAppSheet';
import { Ph, type PhName } from '../../icons/Ph';
import { ChoiceRow, LinkGroup, PrefGroup, PrefRow, SegToggle, TinySwitch, type ChoiceOption } from '../../components/prefs';
import { PINNABLE_WIDGETS, requestPinWidget } from '../../platform/widgets';
import { backupFileName } from '../../services/backup';
import { canUseFiles, downloadBytes, pickFileBytes } from '../../platform/backupFiles';
import { LOCALE_NAMES } from '../../i18n/i18n';
import { useT, useLocale } from '../../i18n/useT';
import { weekdayInitial, weekdayName } from '../../utils/dates';
import { usualStartMinute, usualWeekdays } from '../../stats/stats';
import { fmt } from '../../utils/num';
import {
  getAuthState,
  logoutAuth,
  subscribeAuthState,
  type AuthStateSnapshot,
} from '../../services/api';
import {
  cancelScheduledCloudPush,
  getSyncState,
  pullFromCloud,
  pushToCloud,
  subscribeSyncState,
  type SyncStateSnapshot,
} from '../../services/sync';

/** Dart _kRepoUrl and the links built from it. */
const REPO_URL = 'https://github.com/InlitX/GymMane';
const BUG_URL = `${REPO_URL}/issues/new?labels=bug`;
const FEATURE_URL = `${REPO_URL}/issues/new?labels=enhancement`;
const KOFI_URL = 'https://ko-fi.com/inlitx';

const KG_STEPS = [0.5, 1.0, 1.25, 2.0, 2.5, 5.0];
const LB_STEPS = [1.0, 2.5, 5.0, 10.0];
/** Dart SettingsState.weekStarts. */
const WEEK_STARTS = [1, 6, 7];

/** RN-only: the web build has no share sheet, so files download instead.
 * Flutter has no equivalent string, so this is deliberately not an ARB key. */
const WEB_ONLY = 'Available in the web build.';

/**
 * Preferences, ported from lib/screens/settings_screen.dart — same sections,
 * same order, same rows, same icons.
 */
export function SettingsScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [status, setStatus] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [strava, setStrava] = useState(false);
  const [alarmSheet, setAlarmSheet] = useState(false);
  const [importApp, setImportApp] = useState(false);
  const [auth, setAuth] = useState<AuthStateSnapshot>(() => getAuthState());
  const [syncState, setSyncState] = useState<SyncStateSnapshot>(() => getSyncState());

  useEffect(() => {
    const unsubAuth = subscribeAuthState(setAuth);
    const unsubSync = subscribeSyncState(setSyncState);
    return () => {
      unsubAuth();
      unsubSync();
    };
  }, []);

  if (data == null) return null;

  const s = data.settings;
  const set = store.getState().updateSettings;
  const isLb = s.units === 'lb';
  const steps = isLb ? LB_STEPS : KG_STEPS;
  const curStep = isLb ? s.stepLb : s.stepKg;

  /** Dart _open: the link goes to the browser, with a note if it will not. */
  const go = (url: string): void => {
    void openLink(url, setStatus, t('cantOpenLink'));
  };

  // Dart _habitLabel: the weekday initials and the usual start time.
  const habitDays = usualWeekdays(data.collections.sessions);
  const habitAt = usualStartMinute(data.collections.sessions);
  const habitLabel =
    habitDays.length === 0 || habitAt == null
      ? null
      : `${habitDays.map((w) => weekdayInitial(w, locale)).join(' ')} · ${minutesLabel(habitAt)}`;
  const reminderValue =
    s.trainReminderMin == null
      ? t('restOff')
      : !s.smartReminder
        ? minutesLabel(s.trainReminderMin)
        : (habitLabel ?? t('reminderSmart'));

  const doExport = (): void => {
    // Async now: the archive carries the photo files, which have to be read.
    void store.getState().exportBackup().then(async (bytes) => {
      if (bytes == null) {
        setStatus(t('nothingToExport'));
        return;
      }
      const ok = await downloadBytes(backupFileName(), bytes);
      setStatus(ok ? `${backupFileName()} (${(bytes.length / 1024).toFixed(1)} KB)` : WEB_ONLY);
    });
  };
  /**
   * Dart _addWidget calls HomeWidgetBridge.updateNow() first so the widget is
   * not placed blank. RN does not need that step: AppShell pushes the numbers
   * whenever they change, so a placed widget is already current.
   *
   * A launcher that will not offer the pin is not a failure -- Dart says
   * where to find it by hand, and so does this.
   */
  const addWidget = async (provider: string): Promise<void> => {
    const ok = await requestPinWidget(provider);
    if (!ok) setStatus(t('pinUnsupported'));
  };

  const doExportCsv = (): void => {
    const text = store.getState().exportCsvText();
    const bytes = new TextEncoder().encode(text);
    const stamp = backupFileName().replace('.zip', '').replace('gymmane-backup-', '');
    void downloadBytes(`gymmane-${stamp}.csv`, bytes, 'text/csv').then((ok) => {
      setStatus(ok ? `${(bytes.length / 1024).toFixed(1)} KB` : WEB_ONLY);
    });
  };
  const doImport = (): void => {
    void pickFileBytes('.zip,application/zip').then(async (bytes) => {
      if (bytes == null) return;
      const ok = await store.getState().importBackup(bytes);
      setStatus(ok ? t('importBackup') : WEB_ONLY);
    });
  };

  // Dart effortMode: '' when effort logging is off, else 'rpe' / 'rir'.
  const effortMode = s.logRpe ? s.effortScale : '';
  const setEffortMode = (v: string): void => {
    if (v === '') set({ logRpe: false });
    else set({ logRpe: true, effortScale: v === 'rir' ? 'rir' : 'rpe' });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <ScreenHeader
          title={t('settings')}
          onBack={() => store.getState().popRoute('settings')}
          backLabel={t('back')}
        />

        {/* -------------------------------------------- ACCOUNT & SYNC */}
        {auth.user != null ? (
          <View style={{ marginBottom: 18 }}>
            <Text style={[styles.sectionLabel, { color: c.textTertiary }]}>ACCOUNT & SYNC</Text>
            <View style={[styles.accountCard, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
              <View style={styles.accountRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.accountName, { color: c.text }]}>{auth.user.name}</Text>
                  <Text style={[styles.accountMeta, { color: c.textSecondary }]}>
                    {auth.user.phone}
                    {auth.user.membership_plan ? ` · ${auth.user.membership_plan}` : ''}
                  </Text>
                  {auth.user.membership_expires_at ? (
                    <Text style={[styles.accountMeta, { color: c.textTertiary }]}>
                      Expires {new Date(auth.user.membership_expires_at).toLocaleDateString()}
                    </Text>
                  ) : null}
                </View>
                <View style={[styles.syncBadge, { backgroundColor: c.bgRaised2 }]}>
                  <Text
                    style={[
                      styles.syncBadgeText,
                      {
                        color:
                          syncState.status === 'synced'
                            ? c.sage
                            : syncState.status === 'error'
                              ? c.danger
                              : syncState.status === 'offline'
                                ? c.warn
                                : c.textSecondary,
                      },
                    ]}
                  >
                    {syncState.status === 'syncing'
                      ? 'Syncing...'
                      : syncState.status === 'synced'
                        ? 'Synced'
                        : syncState.status === 'offline'
                          ? 'Offline'
                          : syncState.status === 'error'
                            ? 'Error'
                            : 'Ready'}
                  </Text>
                </View>
              </View>

              {syncState.lastSyncedAt ? (
                <Text style={[styles.accountMeta, { color: c.textTertiary, marginTop: 6 }]}>
                  Last synced: {new Date(syncState.lastSyncedAt).toLocaleTimeString()}
                </Text>
              ) : null}

              <View style={styles.accountActions}>
                <Pressable
                  onPress={() => {
                    void pushToCloud().then((ok) => {
                      if (ok) void pullFromCloud();
                    });
                  }}
                  disabled={syncState.status === 'syncing'}
                  style={[styles.accountBtn, { backgroundColor: c.bgRaised2, borderColor: c.border }]}
                >
                  <Text style={[styles.accountBtnText, { color: c.text }]}>Sync Now</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    cancelScheduledCloudPush();
                    void logoutAuth();
                  }}
                  style={[styles.accountBtn, { backgroundColor: c.bgRaised2, borderColor: c.border }]}
                >
                  <Text style={[styles.accountBtnText, { color: c.danger }]}>Logout</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}

        {/* ---------------------------------------------------- GENERAL */}
        <PrefGroup label={t('sectionGeneral')}>
          <ChoiceRow
            icon="moon"
            label={t('theme')}
            value={s.themePref}
            onPick={(v) => set({ themePref: v })}
            hint={t('themeAutoHint')}
            options={[
              { key: 'system', label: t('themeAuto'), icon: 'circleHalf' },
              { key: 'dark', label: t('darkTheme'), icon: 'moon' },
              { key: 'amoled', label: t('amoledTheme'), icon: 'moonStars' },
              { key: 'light', label: t('lightTheme'), icon: 'sun' },
            ]}
          />
          <PrefRow icon="translate" label={t('languageLabel')} onPress={() => store.getState().goLanguage()}>
            <ValueCaret value={LOCALE_NAMES[s.language] ?? s.language} />
          </PrefRow>
          <PrefRow icon="scales" label={t('unitsLabel')}>
            <SegToggle
              value={s.units}
              onPick={(v) => store.getState().setUnits(v === 'lb' ? 'lb' : 'kg')}
              options={[
                { key: 'kg', label: 'kg' },
                { key: 'lb', label: 'lb' },
              ]}
            />
          </PrefRow>
          <ChoiceRow
            icon="calendarBlank"
            label={t('weekStartSetting')}
            value={String(s.weekStartDay)}
            onPick={(v) => set({ weekStartDay: Number.parseInt(v, 10) })}
            options={WEEK_STARTS.map((d) => ({
              key: String(d),
              label: weekdayName(d, locale),
              icon: 'calendarBlank' as const,
            }))}
          />
          <PrefRow
            icon="gridNine"
            label={t('heatmapLabelsSetting')}
            onPress={() => set({ heatmapLabels: !s.heatmapLabels })}
          >
            <TinySwitch on={s.heatmapLabels} />
          </PrefRow>
          <ChoiceRow
            icon="image"
            label={t('background')}
            value={s.bgPattern}
            onPick={(v) => set({ bgPattern: v })}
            options={[
              { key: 'dots', label: t('bgDots'), icon: 'dotsNine' },
              { key: 'grid', label: t('bgGrid'), icon: 'gridFour' },
              { key: 'none', label: t('bgNone'), icon: 'prohibit' },
            ]}
          />
        </PrefGroup>

        {/* --------------------------------------------------- TRAINING */}
        <PrefGroup label={t('sectionTraining')}>
          <PrefRow icon="timer" label={t('restTimer')} hint={t('restRowHint')}>
            <Stepper
              display={`${s.restSeconds}s`}
              onDec={() => store.getState().setRestSeconds(Math.max(15, s.restSeconds - 15))}
              onInc={() => store.getState().setRestSeconds(Math.min(600, s.restSeconds + 15))}
            />
          </PrefRow>
          <ChoiceRow
            icon="gauge"
            label={t('effortSetting')}
            value={effortMode}
            onPick={setEffortMode}
            hint={t('effortHint')}
            rowHint={t('effortRowHint')}
            options={[
              { key: '', label: t('restOff'), icon: 'prohibit' },
              { key: 'rpe', label: 'RPE', icon: 'gauge' },
              { key: 'rir', label: 'RIR', icon: 'arrowCounterClockwise' },
            ]}
          />
          <ChoiceRow
            icon="barbell"
            label={t('weightStepSetting')}
            value={String(curStep)}
            onPick={(v) => {
              const n = Number.parseFloat(v);
              set(isLb ? { stepLb: n } : { stepKg: n });
            }}
            rowHint={t('weightStepHint')}
            options={steps.map((n): ChoiceOption => ({
              key: String(n),
              label: `${fmt(n)} ${s.units}`,
              icon: 'barbell',
            }))}
          />
          <PrefRow
            icon="skipForward"
            label={t('autoAdvance')}
            hint={t('autoAdvanceHint')}
            onPress={() => set({ autoAdvance: !s.autoAdvance })}
          >
            <TinySwitch on={s.autoAdvance} />
          </PrefRow>
          <PrefRow
            icon="timer"
            label={t('countdownSetting')}
            hint={t('countdownHint')}
            onPress={() => set({ startCountdown: !s.startCountdown })}
          >
            <TinySwitch on={s.startCountdown} />
          </PrefRow>
          <PrefRow
            icon="sun"
            label={t('keepScreenOn')}
            hint={t('keepScreenOnHint')}
            onPress={() => set({ keepScreenOn: !s.keepScreenOn })}
          >
            <TinySwitch on={s.keepScreenOn} />
          </PrefRow>
          <PrefRow
            icon="stack"
            label={t('multiPlanSetting')}
            hint={t('multiPlanHint')}
            onPress={() => set({ multiPlan: !s.multiPlan })}
          >
            <TinySwitch on={s.multiPlan} />
          </PrefRow>
          <PrefRow
            icon="stairs"
            label={t('levelHintsSetting')}
            onPress={() => set({ levelHints: !s.levelHints })}
          >
            <TinySwitch on={s.levelHints} />
          </PrefRow>
          <ChoiceRow
            icon="filmStrip"
            label={t('demoSizeTitle')}
            value={s.demoSize}
            onPick={(v) => set({ demoSize: v })}
            rowHint={t('demoSizeRowHint')}
            options={[
              { key: 'large', label: t('demoLarge'), icon: 'rectangle' },
              { key: 'small', label: t('demoSmall'), icon: 'square' },
              { key: 'off', label: t('demoOff'), icon: 'eyeSlash' },
            ]}
          />
          <ChoiceRow
            icon="repeat"
            label={t('demoLoopTitle')}
            value={s.demoLoop}
            onPick={(v) => set({ demoLoop: v })}
            hint={t('demoLoopHint')}
            rowHint={t('demoLoopRowHint')}
            options={[
              { key: 'always', label: t('demoLoopAlways'), icon: 'repeat' },
              { key: 'short', label: t('demoLoopShort'), icon: 'timer' },
            ]}
          />
        </PrefGroup>

        {/* ----------------------------------------------------- ALERTS */}
        {/* Dart puts a link group of its own here, between Training and
            Alerts, and it is the only way to Places from Settings. */}
        <View style={{ marginTop: 18 }}>
          <LinkGroup
            items={[
              { icon: 'mapPin', label: t('placesLabel'), onPress: () => store.getState().goPlaces() },
            ]}
          />
        </View>

        <PrefGroup label={t('sectionAlerts')}>
          {/* Dart _reminderValue: off, a fixed time, or - on smart - the days
              and time it has learned, falling back to "Smart" until it has
              enough to go on. */}
          <PrefRow icon="bellSimple" label={t('trainReminder')} hint={t('trainReminderRowHint')}>
            <ValueCaret value={reminderValue} />
          </PrefRow>
          <PrefRow
            icon="sparkle"
            label={t('reminderSmart')}
            hint={t('reminderSmartHint')}
            onPress={() => set({ smartReminder: !s.smartReminder })}
          >
            <TinySwitch on={s.smartReminder} />
          </PrefRow>
          <PrefRow
            icon="speakerHigh"
            label={t('alarmSound')}
            hint={t('alarmSoundRowHint')}
            onPress={() => setAlarmSheet(true)}
          >
            <ValueCaret value={s.alarmSoundName ?? t('alarmDefaultName')} />
          </PrefRow>
          <ChoiceRow
            icon="vibrate"
            label={t('alarmStyleTitle')}
            value={s.alarmStyle}
            onPick={(v) => set({ alarmStyle: v })}
            hint={t('alarmStyleHint')}
            rowHint={t('alarmStyleRowHint')}
            options={[
              { key: 'loud', label: t('alarmStyleLoud'), icon: 'bellRinging' },
              { key: 'quiet', label: t('alarmStyleQuiet'), icon: 'bellSimpleSlash' },
              { key: 'vibrate', label: t('alarmStyleVibrate'), icon: 'vibrate' },
            ]}
          />
          <PrefRow
            icon="bellSimple"
            label={t('toastSoundSetting')}
            onPress={() => set({ toastSound: !s.toastSound })}
          >
            <TinySwitch on={s.toastSound} />
          </PrefRow>
        </PrefGroup>

        {/* ------------------------------------------------------- HOME */}
        <PrefGroup label={t('sectionHome')}>
          <PrefRow icon="target" label={t('focusCard')} onPress={() => set({ showFocus: !s.showFocus })}>
            <TinySwitch on={s.showFocus} />
          </PrefRow>
          <PrefRow
            icon="sparkle"
            label={t('homeRecommended')}
            onPress={() => set({ showRecommended: !s.showRecommended })}
          >
            <TinySwitch on={s.showRecommended} />
          </PrefRow>
          <PrefRow
            icon="folders"
            label={t('homeRoutines')}
            onPress={() => set({ showRoutineRow: !s.showRoutineRow })}
          >
            <TinySwitch on={s.showRoutineRow} />
          </PrefRow>
          <PrefRow
            icon="chartBar"
            label={t('homeWeekStats')}
            onPress={() => set({ showWeekStats: !s.showWeekStats })}
          >
            <TinySwitch on={s.showWeekStats} />
          </PrefRow>
          <PrefRow
            icon="medal"
            label={t('gamificationSetting')}
            onPress={() => store.getState().toggleGamification()}
          >
            <TinySwitch on={s.gamification} />
          </PrefRow>
        </PrefGroup>

        {/* ---------------------------------------------------- WIDGETS */}
        {/* Dart's own section, between Home and Data. All five widgets were
            built in F8, but nothing in the app offered them -- the only way
            to place one was to find it in the launcher's widget menu. */}
        <View style={{ marginTop: 18 }}>
          <Text style={[styles.sectionLabel, { color: c.textTertiary }]}>
            {t('sectionWidgets').toUpperCase()}
          </Text>
          <LinkGroup
            items={PINNABLE_WIDGETS.map((w) => ({
              icon: w.icon as PhName,
              label: t(w.key),
              onPress: () => void addWidget(w.provider),
            }))}
          />
        </View>

        {/* ------------------------------------------------------- DATA */}
        <View style={{ marginTop: 18 }}>
          <Text style={[styles.sectionLabel, { color: c.textTertiary }]}>{t('sectionData').toUpperCase()}</Text>
          <LinkGroup
            danger={5}
            items={[
              { icon: 'fileCsv', label: t('exportCsv'), onPress: doExportCsv },
              { icon: 'fileZip', label: t('exportBackup'), onPress: doExport },
              { icon: 'downloadSimple', label: t('importBackup'), onPress: doImport },
              { icon: 'arrowSquareIn', label: t('importFromApp'), onPress: () => setImportApp(true) },
              { icon: 'export', label: t('stravaRow'), onPress: () => setStrava(true) },
              { icon: 'trash', label: t('resetData'), onPress: () => setConfirmReset(true) },
            ]}
          />
          {status != null ? <Text style={[styles.status, { color: c.accent }]}>{status}</Text> : null}
          {!canUseFiles() ? (
            <Text style={[styles.note, { color: c.textTertiary }]}>{WEB_ONLY}</Text>
          ) : null}
        </View>

        {/* ---------------------------------------------------- SUPPORT */}
        <View style={{ marginTop: 18 }}>
          <Text style={[styles.sectionLabel, { color: c.textTertiary }]}>{t('support').toUpperCase()}</Text>
          <LinkGroup
            items={[
              { icon: 'bug', label: t('reportBug'), onPress: () => go(BUG_URL) },
              { icon: 'lightbulb', label: t('requestFeature'), onPress: () => go(FEATURE_URL) },
              { icon: 'githubLogo', label: t('starOnGithub'), onPress: () => go(REPO_URL) },
              { icon: 'coffee', label: t('buyCoffee'), onPress: () => go(KOFI_URL) },
            ]}
          />
        </View>

        <View style={{ marginTop: 22 }}>
          <LinkGroup
            items={[
              { icon: 'info', label: t('aboutGymmane'), onPress: () => store.getState().goAbout() },
            ]}
          />
        </View>
      </ScrollView>

      {strava ? <StravaSheet onClose={() => setStrava(false)} /> : null}
      {alarmSheet ? <AlarmSoundSheet onClose={() => setAlarmSheet(false)} /> : null}
      {importApp ? (
        <ImportAppSheet onClose={() => setImportApp(false)} onResult={setStatus} />
      ) : null}

      <ConfirmSheet
        visible={confirmReset}
        title={t('resetTitle')}
        body={t('resetBody')}
        confirmLabel={t('resetData')}
        cancelLabel={t('cancel')}
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          store.getState().resetAllData();
        }}
      />
    </View>
  );
}

function ValueCaret({ value }: { value: string }): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text numberOfLines={1} style={[styles.value, { color: c.textSecondary }]}>
        {value}
      </Text>
      <Caret />
    </View>
  );
}

function Caret(): React.JSX.Element {
  const c = useTheme();
  return <Ph name="caretRight" size={15} color={c.textTertiary} />;
}

function Stepper({
  display,
  onDec,
  onInc,
}: {
  display: string;
  onDec: () => void;
  onInc: () => void;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={styles.stepper}>
      <Pressable onPress={onDec} hitSlop={6} style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}>
        <Ph name="minus" weight="bold" size={14} color={c.text} />
      </Pressable>
      <Text style={[styles.stepVal, { color: c.text }]}>{display}</Text>
      <Pressable onPress={onInc} hitSlop={6} style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}>
        <Ph name="plus" weight="bold" size={14} color={c.text} />
      </Pressable>
    </View>
  );
}

/** "30 min" / "1 h 30" for the reminder row. */
function minutesLabel(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} h` : `${h} h ${m}`;
}

const styles = StyleSheet.create({
  sectionLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3, marginBottom: 8 },
  value: { fontSize: 13, fontWeight: '600', maxWidth: 128, marginRight: 6, textAlign: 'right' },
  status: { fontSize: 13, fontWeight: '600', marginTop: 10 },
  note: { fontSize: 11.5, lineHeight: 16, marginTop: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  stepVal: { fontSize: 14, fontWeight: '700', minWidth: 46, textAlign: 'center' },
  accountCard: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14 },
  accountRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  accountName: { fontSize: 15.5, fontWeight: '700' },
  accountMeta: { fontSize: 12.5, marginTop: 2 },
  syncBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  syncBadgeText: { fontSize: 11.5, fontWeight: '700' },
  accountActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  accountBtn: { flex: 1, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 9, alignItems: 'center' },
  accountBtnText: { fontSize: 13, fontWeight: '700' },
});

