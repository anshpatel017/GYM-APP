import React, { useEffect, useRef, useState } from 'react';
import { AppState, View, StyleSheet } from 'react-native';
import { store, useStore } from '../state/useStore';
import {
  keepScreenOn as applyKeepScreenOn,
  shouldKeepScreenOn,
} from '../services/screenAwake';
import {
  cancelRestAlarm,
  fireRestNow,
  scheduleRestAlarm,
  setAlarmStyle,
  setCustomAlarmSound,
  stopRestSound,
} from '../services/restAlarm';
import { setLoudAudio } from '../platform/buzzer';
import { hideLive, onLiveAction, showLive } from '../platform/liveWorkout';
import { liveContent } from '../services/liveWorkout';
import { localizedExerciseName } from '../catalog/catalogI18n';
import { t } from '../i18n/i18n';
import { isRepsOnly } from '../catalog/library';
import { pendingAfter } from '../state/sessionLogic';
import { loggedSetLabel } from '../utils/format';
import { weekdayInitial } from '../utils/dates';
import { Units } from '../utils/units';
import {
  cancelProgressReminder,
  cancelTrainReminders,
  reminderMinute,
  reminderWeekdays,
  scheduleProgressReminder,
  scheduleTrainReminders,
  trainedToday,
} from '../services/reminders';
import { goalPct, heatmapWeeksFor, isDayDone, usualStartMinute, usualWeekdays } from '../stats/stats';
import { muscleHeatOver } from '../stats/muscleSets';
import { titleCase } from '../utils/format';

/** Dart home_widget_bridge.bodyDays. */
const BODY_WIDGET_DAYS = 7;
import { streak as streakOf, weeklyPlanWeekdays, weeklyTarget } from '../state/selectors';
import { nextPhotoDue } from '../stats/photos';
import { updateWidgets } from '../platform/widgets';
import { takeIncomingText } from '../platform/incoming';
import { PlanImportSheet } from '../features/routines/PlanImportSheet';
import { bodyWidget, heatmapWidget, statsWidget, todayWidget, weekWidget } from '../services/widgets';
import { useTheme } from '../theme/ThemeProvider';
import { useLocale } from '../i18n/useT';
import { NavBar } from './NavBar';
import { AppBackground } from './AppBackground';
import { StartCountdown } from './StartCountdown';
import { AwardCelebration } from './AwardCelebration';
import { ToastHost } from './Toast';
import { ParkedPill } from './ParkedPill';
import { StartSheetHost } from '../features/train/StartSheetHost';
import { HomeScreen } from '../features/home/HomeScreen';
import { LibraryScreen } from '../features/library/LibraryScreen';
import { ExerciseDetailScreen } from '../features/library/ExerciseDetailScreen';
import { TrainScreen } from '../features/train/TrainScreen';
import { SessionScreen } from '../features/session/SessionScreen';
import { FinishSummaryScreen } from '../features/session/FinishSummaryScreen';
import { StickerScreen } from '../features/session/StickerScreen';
import { ProgressScreen } from '../features/progress/ProgressScreen';
import { RoutinesScreen } from '../features/routines/RoutinesScreen';
import { RoutineEditScreen } from '../features/routines/RoutineEditScreen';
import { MeasuresScreen } from '../features/measures/MeasuresScreen';
import { ProfileScreen } from '../features/profile/ProfileScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { LanguageScreen } from '../features/settings/LanguageScreen';
import { AwardsScreen } from '../features/awards/AwardsScreen';
import { AboutScreen } from '../features/about/AboutScreen';
import { NotesScreen } from '../features/notes/NotesScreen';
import { NoteEditScreen } from '../features/notes/NoteEditScreen';
import { PlacesScreen } from '../features/places/PlacesScreen';
import { ToolsScreen } from '../features/tools/ToolsScreen';
import { ToolDetailScreen } from '../features/tools/ToolDetailScreen';
import { TimelineScreen } from '../features/timeline/TimelineScreen';
import { CompareScreen } from '../features/timeline/CompareScreen';
import { MomentsScreen } from '../features/moments/MomentsScreen';
import { AiPlanScreen } from '../features/plan/AiPlanScreen';
import { PlaceholderScreen } from '../features/PlaceholderScreen';
import { OnboardingScreen } from '../features/OnboardingScreen';
import { LoginScreen } from '../features/auth/LoginScreen';
import { AUTH_KEY } from '../platform/blob';
import { pickStorage } from '../platform/pickStorage';
import {
  fetchAuthMe,
  getAuthState,
  loadAuthSession,
  setAuthStorage,
  subscribeAuthState,
  type AuthStateSnapshot,
} from '../services/api';
import { pullFromCloud } from '../services/sync';

const TITLES: Record<string, string> = {};

function screenFor(route: string): React.JSX.Element {
  switch (route) {
    case 'home':
      return <HomeScreen />;
    case 'exercises':
      return <LibraryScreen />;
    case 'exercise-detail':
      return <ExerciseDetailScreen />;
    case 'train':
      return <TrainScreen />;
    case 'session':
      return <SessionScreen />;
    case 'finish':
      return <FinishSummaryScreen />;
    case 'sticker':
      return <StickerScreen />;
    case 'progress':
      return <ProgressScreen />;
    case 'routines':
      return <RoutinesScreen />;
    case 'routine-edit':
      return <RoutineEditScreen key={store.getState().activeRoutineId ?? 'none'} />;
    case 'measures':
      return <MeasuresScreen />;
    case 'settings':
      return <ProfileScreen />;
    case 'preferences':
      return <SettingsScreen />;
    case 'language':
      return <LanguageScreen />;
    case 'awards':
      return <AwardsScreen />;
    case 'about':
      return <AboutScreen />;
    case 'notes':
      return <NotesScreen />;
    case 'note-edit':
      return <NoteEditScreen />;
    case 'places':
      return <PlacesScreen />;
    case 'tools':
      return <ToolsScreen />;
    case 'tool-detail':
      return <ToolDetailScreen />;
    case 'timeline':
      return <TimelineScreen />;
    case 'compare':
      return <CompareScreen />;
    case 'moments':
      return <MomentsScreen />;
    case 'ai-plan':
      return <AiPlanScreen />;
    default:
      return <PlaceholderScreen title={TITLES[route] ?? route} route={route} />;
  }
}

/** Root route switch + the floating nav, mirroring lib/app/app_shell.dart. */
export function AppShell(): React.JSX.Element {
  const onboarded = useStore((s) => s.data?.settings.onboarded ?? false);
  const route = useStore((s) => s.route);
  const showNav = useStore((s) => s.showNav());
  const c = useTheme();
  const [auth, setAuth] = useState<AuthStateSnapshot>(() => ({
    ...getAuthState(),
    status: 'loading',
  }));

  useEffect(() => {
    setAuthStorage(pickStorage(AUTH_KEY));
    const unsub = subscribeAuthState((next) => setAuth(next));
    void loadAuthSession().then((loaded) => {
      if (loaded.status === 'authenticated') {
        void fetchAuthMe().catch(() => {
          // Offline on launch: keep working locally
        });
        void pullFromCloud();
      }
    });
    return unsub;
  }, []);

  // Dart main.dart _sessionSideEffects: hold the screen awake while a live
  // (non-manual) session is on screen. Selected as primitives so the effect
  // re-runs when the session's own flags change, not just when it is swapped.
  const keepAwakeSetting = useStore((s) => s.data?.settings.keepScreenOn ?? true);
  const hasLive = useStore((s) => s.data?.collections.live != null);
  const liveComplete = useStore((s) => s.data?.collections.live?.complete === true);
  const liveManual = useStore((s) => s.data?.collections.live?.manual === true);

  useEffect(() => {
    void applyKeepScreenOn(
      shouldKeepScreenOn({
        route,
        live: hasLive ? { complete: liveComplete, manual: liveManual } : null,
        keepScreenOn: keepAwakeSetting,
      }),
    );
  }, [route, hasLive, liveComplete, liveManual, keepAwakeSetting]);

  // Dart workout_state: _armRest schedules RestAlarm, pause/skip/finish cancel
  // it, and nudge re-arms. The store already nulls restEndsAt on pause and
  // restores it on resume, so watching that one deadline reproduces all of it.
  const alarmStyle = useStore((st) => st.data?.settings.alarmStyle ?? 'quiet');
  const restEndsMs = useStore(
    (st) => st.data?.collections.live?.restEndsAt?.getTime() ?? null,
  );

  const alarmSound = useStore((st) => st.data?.settings.alarmSound ?? null);

  useEffect(() => {
    setAlarmStyle(alarmStyle);
    void setLoudAudio(alarmStyle === 'loud');
  }, [alarmStyle]);

  // Dart fit_state: RestAlarm.instance.customSoundPath = alarmSoundPath.
  useEffect(() => {
    setCustomAlarmSound(alarmSound);
  }, [alarmSound]);

  // The deadline we last armed, so a rest that simply ran out can be told
  // apart from one that was skipped or paused.
  const restDeadline = useRef<number | null>(null);

  useEffect(() => {
    if (restEndsMs != null) {
      restDeadline.current = restEndsMs;
      // Dart startRest calls stopSound: a new rest silences a chime still
      // ringing from the last one.
      void stopRestSound();
      const seconds = (restEndsMs - Date.now()) / 1000;
      if (seconds > 0) void scheduleRestAlarm(seconds);
      else void cancelRestAlarm();
      return;
    }
    // restEndsAt just went null. Dart cancels RestAlarm on pause, skip and
    // finish only — never because the rest ended, since that notification IS
    // the thing the user is waiting for when the app is in their pocket. The
    // in-app tick clears restEndsAt at the same moment the alarm is due, so
    // cancelling here unconditionally would silence every completed rest.
    const due = restDeadline.current;
    restDeadline.current = null;
    if (due != null && Date.now() >= due - 1500) {
      // The rest ran out with the app awake, which is where Dart's periodic
      // timer calls RestAlarm.fireNow(). Backgrounded, JS is suspended and the
      // scheduled notification does the job instead, so this cannot double up.
      if (AppState.currentState === 'active') void fireRestNow();
      return;
    }
    // Skipped or paused: Dart's skipRest cancels the alarm and the sound.
    void cancelRestAlarm();
    void stopRestSound();
  }, [restEndsMs, alarmStyle]);

  // Dart main.dart _sessionSideEffects -> LiveWorkout.sync(): an ongoing
  // notification while a live, non-manual session is running. Dart's _push
  // ends it when the session is null, complete or manual.
  const sessionRev = useStore((st) => st.sessionRev);
  const liveIndex = useStore((st) => st.data?.collections.live?.currentIndex ?? 0);
  const appLocale = useLocale();

  useEffect(() => {
    const data = store.getState().data;
    const live = data?.collections.live;
    if (data == null || live == null || live.complete || live.manual) {
      void hideLive();
      return;
    }
    const total = live.exercises.length;
    const idx = Math.min(Math.max(liveIndex, 0), Math.max(total - 1, 0));
    const ex = live.exercises[idx] ?? null;
    const units = new Units(data.settings);
    const repsOnly = ex == null ? false : isRepsOnly(data, ex.id);
    const content = liveContent({
      paused: store.getState().sessionPaused,
      exerciseName:
        ex == null ? null : localizedExerciseName(ex.id, appLocale, ex.name),
      sets: (ex?.sets ?? []).map((st) => ({
        done: st.done,
        reps: st.reps,
        weightLabel: repsOnly ? null : units.weightLabel(st.weight),
        loggedLabel:
          st.sec != null || st.km != null ? loggedSetLabel(st.logged, units) : null,
      })),
      index: idx,
      total,
      // Dart: resting is only true when not paused.
      resting:
        !store.getState().sessionPaused &&
        live.restEndsAt != null &&
        live.restEndsAt.getTime() > Date.now(),
      hasNextExercise: pendingAfter(live, idx) != null || idx + 1 < total,
    });
    void showLive(content, { name: t('notifTrainChannel'), why: t('notifTrainChannelWhy') });
  }, [sessionRev, liveIndex, hasLive, liveComplete, liveManual, route, appLocale]);

  // Dart LiveWorkout._act: the notification's buttons drive the same store
  // actions the on-screen controls do.
  useEffect(() => {
    return onLiveAction((id) => {
      const st = store.getState();
      const live = st.data?.collections.live;
      if (live == null || live.complete) return;
      switch (id) {
        case 'done': {
          const idx = Math.min(
            Math.max(live.currentIndex, 0),
            Math.max(live.exercises.length - 1, 0),
          );
          const pending = live.exercises[idx]?.sets.findIndex((x) => !x.done) ?? -1;
          if (pending >= 0) st.toggleSet(idx, pending);
          break;
        }
        case 'pause':
          st.toggleSessionPause();
          break;
        case 'add':
          st.nudgeRest(15);
          break;
        case 'skip':
          st.skipRest();
          break;
        case 'next':
          st.goNextPending();
          break;
        default:
          break;
      }
    });
  }, []);

  // Dart fit_state.syncTrainReminder / timeline_state._syncPhotoReminder.
  // Recomputed from the store inside the effect, keyed on the few primitives
  // that can change the answer, so logging a session re-plans the slots.
  const trainReminderMin = useStore((st) => st.data?.settings.trainReminderMin ?? null);
  const smartReminder = useStore((st) => st.data?.settings.smartReminder ?? false);
  const photoIntervalDays = useStore((st) => st.data?.settings.photoIntervalDays ?? 0);
  const sessionCount = useStore((st) => st.data?.collections.sessions.length ?? 0);
  // The heatmap widget carries resolved colours, so it has to follow the theme
  // and the chosen heat tone as well as the numbers.
  const heatTone = useStore((st) => st.data?.settings.heatTone ?? 'ember');
  const planKey = useStore((st) =>
    Object.keys(st.data?.settings.weeklyPlan ?? {}).sort().join(','),
  );

  useEffect(() => {
    const data = store.getState().data;
    if (data == null) return;
    if (trainReminderMin == null) {
      void cancelTrainReminders();
      return;
    }
    const sessions = data.collections.sessions;
    void scheduleTrainReminders({
      minuteOfDay: reminderMinute({
        smartReminder,
        usualStartMinute: usualStartMinute(sessions),
        trainReminderMin,
      }),
      weekdays: reminderWeekdays({
        smartReminder,
        usualWeekdays: usualWeekdays(sessions),
        weeklyPlanDays: Object.keys(data.settings.weeklyPlan).map(Number),
      }),
      skipToday: trainedToday(sessions.map((x) => x.date), new Date()),
    });
  }, [trainReminderMin, smartReminder, sessionCount, planKey]);

  // Dart main.dart: HomeWidgetBridge.update() after the first frame and on
  // every state change that could move the numbers.
  useEffect(() => {
    const data = store.getState().data;
    if (data == null) return;
    const start = data.settings.weekStartDay;
    updateWidgets({
      ...todayWidget({
        sessionDates: data.collections.sessions.map((x) => x.date),
        plannedWeekdays: weeklyPlanWeekdays(data),
        streak: streakOf(data),
      }),
      ...weekWidget({
        done: Array.from({ length: 7 }, (_, i) => isDayDone(data, i)),
        initials: Array.from({ length: 7 }, (_, i) =>
          weekdayInitial(((start - 1 + i) % 7) + 1, appLocale),
        ),
        goal: weeklyTarget(data),
      }),
      ...statsWidget({
        goalPct: goalPct(data),
        streakCaps: t('streakCaps'),
        daysUnit: t('daysUnit', { n: streakOf(data) }),
        thisWeek: t('thisWeek'),
        goal: t('goal'),
      }),
      // Dart home_widget_bridge: heatmapWeeksFor(26) feeds HeatmapWidgetView,
      // which then windows it to whatever grid fits.
      ...heatmapWidget({
        levels: heatmapWeeksFor(26, start, data.collections.sessions, []),
        colors: c,
        tone: data.settings.heatTone,
        streak: streakOf(data),
      }),
      // Dart home_widget_bridge: muscleHeatOver(bodyDays) with bodyDays = 7.
      ...bodyWidget({
        intensity: muscleHeatOver(data.collections.sessions, BODY_WIDGET_DAYS),
        colors: c,
        tone: data.settings.heatTone,
        label: titleCase(t('muscleMap')),
        days: t('daysShort', { n: BODY_WIDGET_DAYS }),
      }),
    });
  }, [sessionCount, planKey, c, heatTone]);

  useEffect(() => {
    const data = store.getState().data;
    if (data == null) return;
    const due = nextPhotoDue(data);
    if (due == null) {
      void cancelProgressReminder();
      return;
    }
    void scheduleProgressReminder(due, photoIntervalDays);
  }, [photoIntervalDays, sessionCount]);

  // Dart app_shell: a share is offered once, and only when there is somewhere
  // sane to put it — onboarded, and not in the middle of a session.
  const [incoming, setIncoming] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const pull = (): void => {
      void takeIncomingText().then((text) => {
        if (alive && text != null) setIncoming(text);
      });
    };
    pull();
    // A share that arrives while the app is already open comes through
    // onNewIntent, so look again when we return to the foreground.
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') pull();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  const sessionLive = hasLive && !liveComplete;
  const offerIncoming = incoming != null && onboarded && !sessionLive;

  if (auth.status === 'loading') {
    return <View style={[styles.root, { backgroundColor: c.bg }]} />;
  }
  if (auth.status === 'unauthenticated' || auth.status === 'locked') {
    return <LoginScreen auth={auth} />;
  }
  if (!onboarded) return <OnboardingScreen />;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <AppBackground />
      <View style={styles.body}>{screenFor(route)}</View>
      {showNav ? <NavBar /> : null}
      {offerIncoming ? (
        <PlanImportSheet initial={incoming} onClose={() => setIncoming(null)} />
      ) : null}
      <ParkedPill />
      <StartSheetHost />
      <StartCountdown />
      <AwardCelebration />
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1 },
});
