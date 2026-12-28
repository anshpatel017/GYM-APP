/**
 * The app store (Zustand). Two slices:
 *  - router: a string route + stack, mirroring lib/state/fit_core.dart.
 *  - data: the loaded GymData (collections + settings), with a bounded set of
 *    mutations and debounced persistence through a BlobStorage adapter.
 *
 * Mutations reuse the ported pure logic and keep the Flutter semantics; this is a
 * representative set (units, theme, rest, onboarding, favourite, bodyweight) that
 * establishes the pattern — the remaining setters follow the same shape.
 */
import { createStore } from 'zustand/vanilla';
import { BlobStorage } from '../platform/storage';
import { deleteMedia, importMedia, readMediaBytes, writeMediaBytes } from '../platform/mediaStore';
import { finite } from '../persistence/collections';
import { GymData, loadGymData, saveGymData } from '../persistence/gymData';
import { loadSettings, saveSettings } from '../persistence/settings';
import type { CloudSyncPayload } from '../services/api';
import { exportCsv } from '../services/csvExport';
import { awardValueFor } from '../stats/awardState';
import { awardMetric, hasAward, kAwardOrder, type AwardId } from '../catalog/awards';
import { readLegacyFlutterDoc } from '../platform/legacyImport';
import { looksWorthImporting } from '../services/legacyPrefs';
import { Units } from '../utils/units';
import { seedCompare } from '../stats/compare';
import { suggestedFocus } from '../stats/focus';
import {
  isRepsOnly,
  modeOf,
  allExercises,
  cleanAliases,
  cleanSecondary,
  cleanSteps,
  defaultPicksForMuscles,
  kPlacePresetGear,
  kindPicks,
  type CustomExerciseInput,
} from '../catalog/library';
import { Exercise, kExerciseKinds, kExerciseModeIds } from '../models/exercise';
import { kExerciseById, kExercises, kFilterMuscles, kExerciseModes } from '../catalog/exercises';
import { guessMuscle, matchExerciseByName } from '../services/exerciseMatch';
import type { ParsedSession, ParsedWeight } from '../services/importFormats';
import { kDefaultRoutineSets, type ProgramTemplate } from '../catalog/programTemplates';
import type { Json } from '../models/json';
import {
  BodyMeasure,
  BodyweightEntry,
  GymNote,
  GymPlace,
  LoggedExercise,
  LoggedSession,
  LoggedSet,
  Moment,
  PlannedSet,
  Profile,
  Routine,
  SessionSet,
  SetKind,
  WorkoutSession,
  kMeasureKeys,
  kPoses,
} from '../models';
import { ProgressEntry } from '../models/progressShot';
import { parsePlan, plannedSetsFromItem, previewPlan, resolvePlanItemExercise } from '../services/planShare';
import { backupMediaPaths } from '../services/backupZip';
import {
  buildBackupBytes,
  readBackupDoc,
  readBackupMedia,
  type BackupMedia,
} from '../services/backup';
import {
  LEVEL_LATER_MS,
  LEVEL_QUIET_MS,
  offerLevelUp,
  summarizeFinish,
  type FinishSummary,
  type LevelUpOffer,
} from '../stats/finish';
import { LOCALES, setLocale } from '../i18n/i18n';
import { dayKey, round1, round3 } from '../utils/num';
import { Measures } from '../utils/measures';

/** Writable scalar fields of Profile (methods/readonly excluded). */
export type ProfilePatch = Partial<
  Pick<
    Profile,
    'name' | 'sex' | 'age' | 'heightCm' | 'weightKg' | 'activity' | 'weeklyGoal' | 'handle' | 'badge' | 'photo' | 'banner'
  >
>;
import { SessionExercise } from '../models/liveSession';
import {
  openingSets,
  buildSession,
  finishToLoggedSession,
  pendingAfter,
  warmupSetsFor,
} from './sessionLogic';
import { dateForWeekday, dayId, hasSessionOn, todayIndex } from '../stats/stats';
import { buildRoutineSession, chainAt, cloneRoutine, pendingRoutinesOn, planIdsOn, routineSets, routineTitle } from './routineLogic';

const NAV_ROUTES = ['home', 'progress', 'exercises', 'settings'];
const PERSIST_DELAY_MS = 400;

export interface GymStore {
  // router
  route: string;
  routeStack: string[];
  routeDepth(): number;
  showNav(): boolean;
  setRoute(route: string, reset?: boolean): void;
  pushRoute(route: string): void;
  popRoute(fallback?: string): void;
  goHome(): void;
  goProgress(): void;
  goExercises(): void;
  goSettings(): void;
  handleBack(): boolean;
  activeExerciseId: string | null;
  openExercise(id: string): void;
  closeExerciseDetail(): void;

  // live session
  countdownUntil: number | null;
  clearCountdown(): void;
  lastFinish: FinishSummary | null;
  /**
   * Dart keeps `session` after a workout is filed, with complete set, so
   * the finish screen can still offer to save it into its routine. RN
   * clears `live`, so the finished one is held here instead.
   */
  finishedSession: WorkoutSession | null;
  /** Dart filedSession: the entry the last workout was filed as. */
  finishedEntry: LoggedSession | null;
  dismissFinish(): void;
  sessionRev: number;
  sessionStartedMs: number | null;
  /** Dart trainStep: which half of the Train screen opens ('select' or 'review'). */
  trainStep: 'select' | 'review';
  /** Dart timeline_state: which two entries the compare screen is showing and
   *  which pose. Transient — Dart does not persist these either. */
  compareFromId: string | null;
  compareToId: string | null;
  comparePose: string;
  /** Dart trainKind: null for a focus session, else 'warmup' or 'cardio'. */
  trainKind: string | null;
  /** Dart selectedMuscles: what step 1 has ticked on the body map. */
  selectedMuscles: string[];
  /** Dart sessionPicks / pickSeed: step 2's ticks, and the ones made for you. */
  sessionPicks: string[];
  pickSeed: string[];
  toggleMuscle(id: string): void;
  /** Dart trainContinue: seed the picks for the chosen muscles and move on. */
  trainContinue(): void;
  /** Dart trainBack: back to the body map, dropping any kind. */
  trainBack(): void;
  togglePick(id: string): void;
  isPicked(id: string): boolean;
  clearPicks(): void;
  resetDefaultPicks(): void;
  /** Dart toggleResetPicks: one button that clears, then puts back. */
  toggleResetPicks(): void;
  /** Dart startKindWorkout: a warm-up or a cardio session. */
  startKindWorkout(kind: string): void;
  /** Dart startFocusWorkout: open step 1 on today's suggested muscles. */
  startFocusWorkout(): void;
  /** True when this launch adopted the Flutter build's saved data. */
  adoptedLegacyData: boolean;
  /** Dart pendingAwards: earned but not yet celebrated, oldest first. */
  pendingAwards: AwardId[];
  restTotalSec: number;
  startSession(exerciseIds: string[]): void;
  /** Dart summaryLevelUp: the step up the last workout earned. */
  levelUp: LevelUpOffer | null;
  /** Dart levelUpInRoutine: the routine has the old step but not the new one. */
  levelUpInRoutine(): boolean;
  /** Dart levelUpSwap: put the harder one in the routine; returns its title. */
  levelUpSwap(): string | null;
  /** Dart levelUpLater: ask again in three weeks. */
  levelUpLater(): void;
  /** Dart levelUpStay: never ask for this one again, with an undo. */
  levelUpStay(): (() => void) | null;
  /**
   * Dart calls showStartSheet(context, day:) from anywhere. The sheet
   * lives at the shell here, so the day it is open for lives in the
   * store: null when closed, a date (or today) when open.
   */
  startSheetDay: Date | null | undefined;
  openStartSheet(day?: Date): void;
  closeStartSheet(): void;
  /** Dart logDay: the past day a session is being logged for, if any. */
  logDay: Date | null;
  /** Dart _elapsedBefore on a manual session: its duration in seconds. */
  manualSec: number;
  /** Dart manualStart: when the logged workout began, or null if live. */
  manualStart(): Date | null;
  /** Dart manualMinutes: its length, rounded down to whole minutes. */
  manualMinutes(): number;
  /** Dart setManualStart: move the start to this minute of its day. */
  setManualStart(minuteOfDay: number): void;
  /** Dart setManualMinutes: set how long it took. */
  setManualMinutes(minutes: number): void;
  /** Dart sessionPaused: the workout clock and the rest clock both hold. */
  sessionPaused: boolean;
  /** What the clock read when it was paused, so resuming carries on. */
  sessionPausedSec: number;
  toggleSessionPause(): void;
  /** Dart sessionLocked: taps only tick sets until it is unlocked. */
  sessionLocked: boolean;
  toggleSessionLock(on?: boolean): void;
  /** Dart reorderSessionExercise: move one exercise within the workout. */
  reorderSessionExercise(from: number, to: number): void;
  /** Dart hasWarmup / addWarmupSets / removeWarmupSets. */
  hasWarmup(exIdx: number): boolean;
  addWarmupSets(exIdx: number): void;
  removeWarmupSets(exIdx: number): void;
  sessionElapsedSec(): number;
  toggleSet(exIdx: number, setIdx: number): void;
  bumpReps(exIdx: number, setIdx: number, delta: number): void;
  /** Dart setSessionReps: set a rep count outright, not by steps. */
  setSessionReps(exIdx: number, setIdx: number, reps: number): void;
  /** Dart setSessionWeightShown: the same for a weight, in display units. */
  setSessionWeightShown(exIdx: number, setIdx: number, shown: number): void;
  // --- the hold clock (Dart keeps these on the state, not in the blob) ---
  /** Which set is being held, or -1. */
  holdExIdx: number;
  holdSetIdx: number;
  holdTotal: number;
  holdStartsAt: Date | null;
  holdEndsAt: Date | null;
  holdPaused: boolean;
  /** Paused remainders, Dart's _pausedLeadMs / _pausedEndMs. */
  pausedLeadMs: number;
  pausedEndMs: number;
  /** Dart startHold: a 5s lead-in, then the set's own seconds. */
  startHold(exIdx: number, setIdx: number): void;
  stopHold(): void;
  /** Dart _finishHold: stop the clock and tick the set it was running. */
  finishHold(): void;
  /** Dart completeHold: bank what ran (cardio keeps the seconds) and tick the set. */
  completeHold(): void;
  toggleHoldPause(): void;

  // --- editing what you already logged (Dart stats_state) ---
  /** Dart toggleCheckin: mark a day as trained by hand, without a session. */
  toggleCheckin(i: number): void;

  /** Dart deleteSession: remove a logged workout outright. */
  deleteSession(session: LoggedSession): void;
  /** Dart setSessionDuration: correct how long a logged workout took. */
  setSessionDuration(session: LoggedSession, seconds: number): void;
  /** Dart deleteLoggedExercise: drop one exercise from a logged workout. */
  deleteLoggedExercise(session: LoggedSession, exIdx: number): void;
  /** Dart setLoggedReps / bumpLoggedReps. */
  setLoggedReps(session: LoggedSession, exIdx: number, setIdx: number, reps: number): void;
  bumpLoggedReps(session: LoggedSession, exIdx: number, setIdx: number, delta: number): void;
  /** Dart setLoggedWeight / bumpLoggedWeight (steps in display units). */
  setLoggedWeight(session: LoggedSession, exIdx: number, setIdx: number, kg: number): void;
  bumpLoggedWeight(session: LoggedSession, exIdx: number, setIdx: number, dir: number): void;
  /** Dart addLoggedSet: repeat the last set of a logged exercise. */
  addLoggedSet(session: LoggedSession, exIdx: number): void;
  /** Dart removeLoggedSet: drop one set; emptying the exercise removes it. */
  removeLoggedSet(session: LoggedSession, exIdx: number, setIdx: number): void;

  /** Dart nextRoutineToday: another routine still due today, if any. */
  nextRoutineToday(): Routine | null;
  /** Dart startNextRoutine: close this one and open that one. */
  startNextRoutine(): void;
  /** Dart resumeLoggedSession: pull a filed workout back out to carry on. */
  resumeLoggedSession(session: LoggedSession): void;
  /** Dart saveSessionAsRoutine: turn the live workout into a new routine. */
  saveSessionAsRoutine(name: string): string;
  /** Dart sessionEditedRoutine: the workout no longer matches its routine. */
  sessionEditedRoutine(): boolean;
  /** Dart saveSessionIntoRoutine: push those changes back into it. */
  saveSessionIntoRoutine(): void;
  /** Dart insertSet: put a set at a given place, not just on the end. */
  insertSet(exIdx: number, setIdx: number, set: SessionSet): void;
  /** Dart renameSession: give a logged workout a name of its own. */
  renameSession(session: LoggedSession, name: string): void;

  /** Dart addExerciseToSession: drop one in after the current superset chain. */
  addExerciseToSession(id: string): void;
  /** Dart removeSessionExercise: take one out; emptying the session discards it. */
  removeSessionExercise(exIdx: number): void;
  /** Dart swapSessionExercise: replace one, keeping any sets already ticked. */
  swapSessionExercise(exIdx: number, toId: string): void;

  /** Dart setSessionSeconds: a timed set's length, carried to the sets after it. */
  setSessionSeconds(exIdx: number, setIdx: number, sec: number): void;
  bumpSessionSeconds(exIdx: number, setIdx: number, delta: number): void;
  /** Dart setSessionDistanceShown: distance in display units (km or mi). */
  setSessionDistanceShown(exIdx: number, setIdx: number, shown: number): void;
  bumpSessionDistance(exIdx: number, setIdx: number, dir: number): void;
  bumpWeight(exIdx: number, setIdx: number, deltaSteps: number): void;
  /** Cycle a set through normal → warm-up → drop → failure → rest-pause. */
  cycleSetKind(exIdx: number, setIdx: number): void;
  /** Dart setSetKind: pick a kind outright, from the set sheet. */
  setSetKind(exIdx: number, setIdx: number, kind: SetKind): void;
  /** Set (or clear) the RPE/RIR on a set. */
  setSetRpe(exIdx: number, setIdx: number, rpe: number | null): void;
  addSet(exIdx: number): void;
  /** Dart removeSet: drop a set and hand it back, so it can be put back. */
  removeSet(exIdx: number, setIdx: number): SessionSet | null;
  goToExercise(i: number): void;
  nextExercise(): void;
  prevExercise(): void;
  goNextPending(): void;
  startRest(): void;
  skipRest(): void;
  nudgeRest(seconds: number): void;
  finishSession(): void;
  discardSession(): void;
  /** Dart stepOutOfSession: park the live workout and go back to Home. */
  stepOutOfSession(): void;

  // data
  data: GymData | null;
  rawDoc: Json;
  init(storage: BlobStorage): Promise<void>;
  persistNow(skipSyncHook?: boolean): Promise<void>;
  applyCloudSync(payload: CloudSyncPayload, fallbackName?: string): void;

  setUnits(units: 'kg' | 'lb'): void;
  setThemePref(pref: string): void;
  setHeatTone(tone: string): void;
  setRestSeconds(seconds: number): void;
  completeOnboarding(): void;
  toggleFavorite(id: string): void;
  /** Dart hasSecondaryOverride: whether this exercise's helpers were changed. */
  hasSecondaryOverride(id: string): boolean;
  /** Dart setSecondary: pick which muscles an exercise also works. */
  setSecondary(id: string, muscles: string[]): void;
  /** Dart resetSecondary: drop the override and go back to the catalog's own list. */
  resetSecondary(id: string): void;
  addBodyweight(kg: number): void;

  // measurements
  goMeasures(): void;
  addMeasure(key: string, shown: number): void;
  deleteMeasure(measure: BodyMeasure): void;

  // preferences (full settings) + profile hub
  goPreferences(): void;
  goLanguage(): void;
  setLanguage(code: string): void;
  updateSettings(patch: Partial<GymData['settings']>): void;
  updateProfile(patch: ProfilePatch): void;
  goAbout(): void;
  goAwards(): void;
  markAwardsSeen(): void;
  /** Dart toggleGamification: turning medals off also stops the backlog. */
  toggleGamification(): void;
  /** Dart refreshAwards: record anything newly earned, queueing it to celebrate. */
  refreshAwards(silent?: boolean): void;
  /** Dart nextCelebration: the award waiting to be shown, if any. */
  nextCelebration(): AwardId | null;
  /** Dart celebrationShown: dismiss the front of the queue. */
  celebrationShown(): void;
  goPlaces(): void;
  goTools(): void;
  goNotes(exerciseId?: string): void;
  goTimeline(): void;
  goCompare(): void;
  setCompareFrom(id: string): void;
  setCompareTo(id: string): void;
  setComparePose(pose: string): void;
  goMoments(): void;

  // moments (dated photos), ported from lib/state/moments_state.dart
  /** Dart momentPicks: the files ticked for bulk delete. Not persisted. */
  momentPicks: string[];
  /** Dart setAlarmSound / clearAlarmSound: the imported sound's basename. */
  setAlarmSound(basename: string | null, name: string | null): void;
  /** Dart momentsNewest. */
  momentsNewest(): Moment[];
  /** Dart addMoment: copies the picked file into the media store first. */
  addMoment(srcUri: string, note?: string): Promise<boolean>;
  deleteMoment(file: string): void;
  deleteMoments(files: readonly string[]): void;
  toggleMomentPick(file: string): void;
  clearMomentPicks(): void;
  goAiPlan(): void;

  // notes (journal)
  activeNoteId: string | null;
  noteDraftExerciseId: string;
  /** Dart noteDraftDate / noteDraftKind: what a new note starts as. */
  noteDraftDate: Date | null;
  noteDraftKind: number;
  openNoteEditor(opts?: { id?: string; exerciseId?: string | null; date?: Date; kind?: number }): void;
  closeNoteEditor(): void;
  saveNote(opts: { id?: string | null; exerciseId: string; kind: number; text: string }): void;
  deleteNote(id: string): void;

  // places
  addPlace(name: string): string;
  /** Dart addPresetPlace: a gym, a home or outdoors, with its kit already on. */
  addPresetPlace(preset: string, name: string): string;
  renamePlace(id: string, name: string): void;
  deletePlace(id: string): void;
  setActivePlace(id: string): void;
  togglePlaceEquipment(id: string, equip: string): void;
  /** Dart setPlaceBar: the bar this place has, in kilos. */
  setPlaceBar(placeId: string, kg: number): void;
  /** Dart setPlatePairs: how many pairs of one plate size the place has. */
  setPlatePairs(placeId: string, kg: number, pairs: number): void;
  /** Dart clearPlates: forget the bar and the whole plate stock. */
  clearPlates(placeId: string): void;

  // tools
  activeToolId: string | null;
  openTool(id: string): void;
  closeTool(): void;

  // progress shots (moments)
  deleteShot(id: string): void;
  /** Dart attachShot: copy the picked file in and hang it on that day's entry. */
  attachShot(day: Date, pose: string, srcUri: string): Promise<boolean>;
  /** Dart removeShot: drop one pose, and the entry with it when it was the last. */
  removeShot(entryId: string, pose: string): void;
  /** Dart setPhotoInterval: 0 is off, anything else is clamped to 1..365. */
  setPhotoInterval(days: number): void;
  /** Dart setBodyTimeline: which half of the timeline screen you are on. */
  setBodyTimeline(on: boolean): void;

  // backup (full-document .zip, GymMane-compatible)
  /** Dart buildBackupZip: the document plus the photo files. */
  exportBackup(): Promise<Uint8Array | null>;
  /** Dart Store.exportCsv: every logged set as one CSV row. */
  exportCsvText(): string;
  /** Dart importParsedSessions: merge another app's workouts, skipping repeats. */
  importParsedSessions(parsed: ParsedSession[]): number;
  /** Dart importParsedWeights: merge weigh-ins, one per day. */
  importParsedWeights(parsed: ParsedWeight[]): number;
  /** Dart _resetAll: wipe everything back to a fresh install. */
  resetAllData(): void;
  importBackup(bytes: Uint8Array): Promise<boolean>;

  // routines
  activeRoutineId: string | null;
  goRoutines(): void;
  createRoutine(name?: string): string;
  newRoutine(): void;
  openRoutine(id: string): void;
  closeRoutineEdit(): void;
  renameRoutine(id: string, name: string): void;
  deleteRoutine(id: string): void;
  duplicateRoutine(id: string): void;
  toggleRoutineExercise(routineId: string, exId: string): void;
  /**
   * Dart addToRoutineAndEdit: put the exercise in that routine (or in a new
   * one) and open its editor. `null` means "make me one".
   */
  addToRoutineAndEdit(routineId: string | null, exId: string): void;
  setRoutineSetCount(routineId: string, exId: string, n: number): void;
  bumpRoutineSets(routineId: string, exId: string, delta: number): void;
  /** Dart setPlannedSets: replace one exercise's planned sets (empty clears the plan). */
  setPlannedSets(routineId: string, exId: string, sets: PlannedSet[]): void;
  /** Dart setRoutineRest: a per-exercise rest override inside a routine. */
  setRoutineRest(routineId: string, exId: string, seconds: number | null): void;
  /** Dart toggleChain: link this exercise to the next one as a superset. */
  toggleChain(routineId: string, exId: string): void;
  /** Dart replaceRoutineExercise: swap one exercise for another, keeping
   *  its sets, plan, rest and chaining. */
  replaceRoutineExercise(routineId: string, from: string, to: string): void;
  /** Dart deleteBodyweight: drop one weigh-in from the history. */
  deleteBodyweight(entry: BodyweightEntry): void;
  /** Dart assignRoutineToDay: put a routine on a weekday, or clear it. */
  assignRoutineToDay(weekday: number, routineId: string | null): void;
  /** Dart renameGroup: rename a folder, or empty it to ungroup them. */
  renameGroup(from: string, to: string): void;
  /** Dart deleteGroup: delete a folder and every routine in it. */
  deleteGroup(name: string): void;
  /** Dart toggleMultiPlan: allow more than one routine on a day. */
  toggleMultiPlan(): void;
  /** Dart reorderRoutineExercise: move an exercise within a routine. */
  reorderRoutineExercise(routineId: string, from: number, to: number): void;
  /** Dart setRoutineColor: pick one of the six folder hues (by index). */
  setRoutineColor(routineId: string, color: number): void;
  /** Dart setRoutineGroup. */
  setRoutineGroup(routineId: string, group: string): void;
  /** Dart applyTemplate: turn a program template into routines; returns how many were made. */
  applyTemplate(template: ProgramTemplate): number;
  /** Dart setExerciseRest: a per-exercise rest override (null clears it). */
  setExerciseRest(exId: string, seconds: number | null): void;
  /** Dart toggleProgress: turn auto-progression on (seeded at one weight step) or off. */
  toggleProgress(exId: string): void;
  /** Dart bumpProgressStep: nudge the step by half a weight step, clamped. */
  bumpProgressStep(exId: string, dir: number): void;
  /** Dart toggleArchived: hide an exercise from the library. */
  toggleArchived(exId: string): void;
  /** Dart setExerciseBar: a per-exercise bar weight, in display units. */
  setExerciseBar(exId: string, displayWeight: number | null): void;
  /** Dart setExerciseGoal: a target for this exercise, optionally with a due date. */
  setExerciseGoal(exId: string, target: number, due: Date | null): void;
  /** Dart clearExerciseGoal. */
  clearExerciseGoal(exId: string): void;
  /** Dart addCustomExercise: add one of your own; returns its id. */
  addCustomExercise(p: CustomExerciseInput): string;
  /** Dart updateCustomExercise: edit one you added. */
  updateCustomExercise(id: string, p: CustomExerciseInput): void;
  /** Dart deleteCustomExercise. */
  deleteCustomExercise(id: string): void;
  /** Dart mergeExerciseInto: move one of your own exercises' history onto another. */
  mergeExerciseInto(fromId: string, toId: string): boolean;
  /** Dart setExerciseMode: '' (reps & weight), 'time' or 'cardio'. */
  setExerciseMode(exId: string, mode: string): void;
  /** Dart toggleRepsOnly: drop or restore the weight column for one exercise. */
  toggleRepsOnly(exId: string): void;
  /** Dart toggleSuggest: keep an exercise out of the picks made for you. */
  toggleSuggest(exId: string): void;
  /** Dart toggleAutoWarmup: open the workout with ramp-up sets. */
  toggleAutoWarmup(exId: string): void;
  /** Dart startWorkout: open Train on the body map. */
  /** Dart startWorkout([muscles]): open step 1, optionally pre-ticked. */
  startWorkout(initialMuscles?: string[], on?: Date): void;
  /** Dart startPicking: open Train straight on the exercise list. */
  startPicking(on?: Date): void;
  setTrainStep(step: 'select' | 'review'): void;
  togglePlanDay(weekday: number, routineId: string): void;
  /** Dart startRoutine(r, on:): run a routine, live or logged for a past day. */
  startRoutineSession(routineId: string, on?: Date): void;
  /** Parse a shared/AI plan and create routines from it. Returns the preview summary. */
  importPlan(text: string): { routines: number; added: number; missed: string[] };

  // library filters (transient UI state, not persisted)
  exSearch: string;
  exMuscle: string | null;
  exEquipment: string | null;
  exDifficulty: string | null;
  exKind: string | null;
  exFavouritesOnly: boolean;
  exArchivedOnly: boolean;
  exNoGearOnly: boolean;
  exMineOnly: boolean;
  setExSearch(value: string): void;
  setMuscleFilter(id: string): void;
  setEquipmentFilter(equipment: string): void;
  setDifficultyFilter(difficulty: string): void;
  setKindFilter(kind: string): void;
  toggleFavouritesFilter(): void;
  toggleArchivedFilter(): void;
  toggleNoGearFilter(): void;
  toggleMineFilter(): void;
  clearExFilters(): void;
}

/**
 * The vanilla store (no React dependency, so it runs in Node tests). The app
 * layer wraps it in a React hook (src/state/useStore.ts) via zustand's
 * `useStore(store, selector)`.
 */
/** Dart's _customSeq: keeps ids unique when two are added in the same millisecond. */
let customSeq = 0;

function isMode(v: string | undefined): v is (typeof kExerciseModeIds)[number] {
  return v != null && (kExerciseModeIds as readonly string[]).includes(v);
}

function isKind(v: string | undefined): v is (typeof kExerciseKinds)[number] {
  return v != null && (kExerciseKinds as readonly string[]).includes(v);
}

/**
 * Dart _releaseLevel: when a logged workout (or one of its exercises) goes,
 * any level-up prompt that workout triggered is rolled back, so the next
 * session can offer it again instead of thinking you already saw it.
 */
function releaseLevel(data: GymData, session: LoggedSession, ids: readonly string[]): void {
  const ms = session.date.getTime();
  const seen = { ...data.settings.levelSeen };
  const shown = { ...data.settings.levelShown };
  let touched = false;
  for (const id of ids) {
    const at = shown[id];
    if (at == null || at[0] !== ms) continue;
    const prev = at[at.length - 1] ?? 0;
    if (prev === 0) delete seen[id];
    else seen[id] = prev;
    delete shown[id];
    touched = true;
  }
  if (touched) data.settings = { ...data.settings, levelSeen: seen, levelShown: shown };
}

/**
 * Dart _carry: writing a value also fills the sets after it, while they are
 * still untouched — same kind, not ticked, and still showing the old value.
 * So typing 80kg on set 1 sets the rest of the straight sets too.
 */
function carry<T>(
  live: WorkoutSession | null | undefined,
  exIdx: number,
  setIdx: number,
  read: (s: SessionSet) => T,
  write: (s: SessionSet, v: T) => void,
  value: T,
): void {
  const sets = live?.exercises[exIdx]?.sets;
  const st = sets?.[setIdx];
  if (sets == null || st == null) return;
  const before = read(st);
  write(st, value);
  if (before === value) return;
  for (let j = setIdx + 1; j < sets.length; j++) {
    const later = sets[j]!;
    if (later.done || later.kind !== st.kind || read(later) !== before) break;
    write(later, value);
  }
}

/** Dart holdLeadIn: the count-in before a hold actually starts. */
export const HOLD_LEAD_IN = 5;

interface HoldView {
  holdStartsAt: Date | null;
  holdEndsAt: Date | null;
  holdPaused: boolean;
  holdTotal: number;
  pausedLeadMs: number;
  pausedEndMs: number;
}

/** Dart _secondsUntil: whole seconds left, rounded up, never below zero. */
function secondsUntil(at: Date | null): number {
  if (at == null) return 0;
  const left = at.getTime() - Date.now();
  return left <= 0 ? 0 : Math.ceil(left / 1000);
}

/** Dart holdLead: seconds of count-in left. */
export function holdLead(h: HoldView): number {
  return h.holdPaused ? Math.ceil(h.pausedLeadMs / 1000) : secondsUntil(h.holdStartsAt);
}

/** Dart holdRemaining: seconds of the hold left, null when nothing is running. */
export function holdRemaining(h: HoldView): number | null {
  if (h.holdEndsAt == null) return null;
  const left = h.holdPaused ? Math.ceil(h.pausedEndMs / 1000) : secondsUntil(h.holdEndsAt);
  return Math.min(left, h.holdTotal);
}

/** Dart holding. */
export function holding(h: HoldView): boolean {
  return h.holdEndsAt != null;
}

/**
 * Dart _swaps: an exercise that replaced one from the routine maps the old
 * id to the new one, so saving back swaps rather than adds.
 */
function sessionSwaps(
  data: GymData,
  live: WorkoutSession,
  routineIds: readonly string[],
): Map<string, string> {
  const known = new Set(allExercises(data).map((e) => e.id));
  const out = new Map<string, string>();
  for (const e of live.exercises) {
    if (!known.has(e.id)) continue;
    const from = e.swappedFrom;
    if (from != null && routineIds.includes(from) && !routineIds.includes(e.id)) out.set(from, e.id);
  }
  return out;
}

/** Dart _savableForRoutine: what the routine would hold after saving. */
function savableForRoutine(data: GymData, live: WorkoutSession): string[] {
  const known = new Set(allExercises(data).map((e) => e.id));
  const swaps = sessionSwaps(data, live, []);
  return live.exercises.filter((e) => known.has(e.id) && !swaps.has(e.id)).map((e) => e.id);
}

let onPersistHook: (() => void) | null = null;
export function setOnPersistHook(hook: (() => void) | null): void {
  onPersistHook = hook;
}

export const store = createStore<GymStore>((set, get) => {
  let storage: BlobStorage | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let routineSeq = 0;

  const schedulePersist = (): void => {
    if (timer != null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void get().persistNow();
    }, PERSIST_DELAY_MS);
  };

  /** Apply a settings patch immutably, then schedule a save. */
  const patchSettings = (patch: Partial<GymData['settings']>): void => {
    const data = get().data;
    if (data == null) return;
    set({ data: { collections: data.collections, settings: { ...data.settings, ...patch } } });
    schedulePersist();
  };

  const liveOf = (): WorkoutSession | null => get().data?.collections.live ?? null;

  /** Session mutations change the WorkoutSession in place; bump a rev to re-render. */
  const touchSession = (): void => {
    set((st) => ({ sessionRev: st.sessionRev + 1 }));
    schedulePersist();
  };

  /** The weight step, in kg (settings store weights in kg). */
  const weightStepKg = (): number => {
    const s = get().data?.settings;
    if (s == null) return 2.5;
    return s.units === 'lb' ? s.stepLb / 2.20462 : s.stepKg;
  };

  const routineOf = (id: string): Routine | null =>
    get().data?.collections.routines.find((r) => r.id === id) ?? null;

  /** Routine mutations change a Routine in place; replace the array ref to re-render. */
  const commitRoutines = (): void => {
    const data = get().data;
    if (data == null) return;
    set({
      data: { collections: { ...data.collections, routines: [...data.collections.routines] }, settings: data.settings },
    });
    schedulePersist();
  };

  /** Replace one collection array/field immutably, then schedule a save. */
  const patchCollections = (patch: Partial<GymData['collections']>): void => {
    const data = get().data;
    if (data == null) return;
    set({ data: { collections: { ...data.collections, ...patch }, settings: data.settings } });
    schedulePersist();
  };

  /** Mutate the Profile in place then re-emit (Profile is a class instance). */
  const patchProfile = (patch: ProfilePatch): void => {
    const data = get().data;
    if (data == null) return;
    Object.assign(data.collections.profile, patch);
    set({ data: { collections: { ...data.collections }, settings: data.settings } });
    schedulePersist();
  };

  let idSeq = 0;
  const newId = (prefix: string): string => `${prefix}${Date.now().toString(36)}-${idSeq++}`;

  return {
    route: 'home',
    routeStack: [],
    routeDepth(): number {
      return get().routeStack.length;
    },
    showNav(): boolean {
      return NAV_ROUTES.includes(get().route);
    },

    setRoute(route, reset = false): void {
      set((s) => ({ route, routeStack: reset ? [] : s.routeStack }));
    },
    pushRoute(route): void {
      set((s) => ({ route, routeStack: s.route !== route ? [...s.routeStack, s.route] : s.routeStack }));
    },
    popRoute(fallback = 'home'): void {
      set((s) => {
        const stack = [...s.routeStack];
        while (stack.length > 0) {
          const r = stack.pop() as string;
          if (r !== s.route) return { route: r, routeStack: stack };
        }
        return { route: fallback === s.route ? 'home' : fallback, routeStack: [] };
      });
    },
    goHome(): void {
      get().setRoute('home', true);
    },
    goProgress(): void {
      get().setRoute('progress', true);
    },
    goExercises(): void {
      get().setRoute('exercises', true);
    },
    goSettings(): void {
      get().setRoute('settings', true);
    },
    handleBack(): boolean {
      if (get().routeStack.length === 0) return false;
      get().popRoute();
      return true;
    },
    activeExerciseId: null,
    openExercise(id): void {
      set({ activeExerciseId: id });
      get().pushRoute('exercise-detail');
    },
    closeExerciseDetail(): void {
      get().popRoute('exercises');
    },

    sessionRev: 0,
    sessionStartedMs: null,
    levelUp: null,
    startSheetDay: undefined,
    logDay: null,
    manualSec: 0,
    sessionPaused: false,
    sessionPausedSec: 0,
    sessionLocked: false,
    trainStep: 'select',
    compareFromId: null,
    compareToId: null,
    comparePose: 'front',
    trainKind: null,
    selectedMuscles: [],
    sessionPicks: [],
    pickSeed: [],
    adoptedLegacyData: false,
    pendingAwards: [],
    restTotalSec: 0,

    startSession(exerciseIds): void {
      const data = get().data;
      if (data == null) return;
      const live = buildSession(data, exerciseIds);
      if (live.exercises.length === 0) return;
      // Dart _beginSession: a day means this is being logged after the fact,
      // so it is stamped at noon, marked manual, and never ticks.
      const on = get().logDay;
      if (on != null) {
        live.loggedAt = new Date(on.getFullYear(), on.getMonth(), on.getDate(), 12);
        live.manual = true;
      }
      set((st) => ({
        data: { collections: { ...data.collections, live }, settings: data.settings },
        sessionStartedMs: on == null ? Date.now() : null,
        logDay: null,
        manualSec: 0,
        sessionPaused: false,
        sessionPausedSec: 0,
        sessionLocked: false,
        sessionRev: st.sessionRev + 1,
      }));
      get().pushRoute('session');
      if (data.settings.startCountdown && on == null) set({ countdownUntil: Date.now() + 3000 });
      schedulePersist();
    },

    sessionElapsedSec(): number {
      // Dart keeps _elapsedBefore and _runningSince; one effective start time
      // plus the banked reading does the same job here. A manual session has
      // no running clock at all - its length is whatever you set.
      if (get().data?.collections.live?.manual === true) return get().manualSec;
      if (get().sessionPaused) return get().sessionPausedSec;
      const started = get().sessionStartedMs;
      return started == null ? 0 : Math.floor((Date.now() - started) / 1000);
    },

    manualStart(): Date | null {
      const live = get().data?.collections.live;
      const at = live?.loggedAt ?? null;
      if (live == null || !live.manual || at == null) return null;
      return new Date(at.getTime() - get().manualSec * 1000);
    },

    manualMinutes(): number {
      return Math.trunc(get().manualSec / 60);
    },

    setManualStart(minuteOfDay): void {
      const live = get().data?.collections.live;
      const start = get().manualStart();
      if (live == null || start == null) return;
      const next = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate(),
        Math.trunc(minuteOfDay / 60),
        minuteOfDay % 60,
      );
      live.loggedAt = new Date(next.getTime() + get().manualSec * 1000);
      touchSession();
    },

    setManualMinutes(minutes): void {
      const live = get().data?.collections.live;
      const start = get().manualStart();
      if (live == null || start == null) return;
      const sec = Math.min(24 * 60, Math.max(0, Math.trunc(minutes))) * 60;
      set({ manualSec: sec });
      live.loggedAt = new Date(start.getTime() + sec * 1000);
      touchSession();
    },

    toggleSessionPause(): void {
      const live = get().data?.collections.live;
      // Dart pauses the hold clock along with the session.
      if (holding(get()) && !get().holdPaused) get().toggleHoldPause();
      if (get().sessionPaused) {
        const frozen = live?.restFrozen ?? null;
        if (live != null) {
          live.restFrozen = null;
          live.restEndsAt = frozen != null && frozen > 0 ? new Date(Date.now() + frozen * 1000) : null;
        }
        set({
          sessionPaused: false,
          sessionStartedMs: Date.now() - get().sessionPausedSec * 1000,
        });
      } else {
        const ran = get().sessionElapsedSec();
        if (live != null) {
          live.restFrozen = live.restRemaining;
          live.restEndsAt = null;
        }
        set({ sessionPaused: true, sessionPausedSec: ran, sessionStartedMs: null });
      }
      set({ sessionRev: get().sessionRev + 1 });
      schedulePersist();
    },

    toggleSessionLock(on): void {
      set({ sessionLocked: on ?? !get().sessionLocked });
    },

    reorderSessionExercise(from, to): void {
      const live = get().data?.collections.live;
      if (live == null || from < 0 || from >= live.exercises.length) return;
      // Dart takes the index in the list as it was before the row was lifted,
      // so a downward move is one further along than it looks.
      let at = to > from ? to - 1 : to;
      at = Math.min(Math.max(at, 0), live.exercises.length - 1);
      if (at === from) return;
      const [moved] = live.exercises.splice(from, 1);
      if (moved == null) return;
      live.exercises.splice(at, 0, moved);
      // Keep pointing at the same exercise you were on.
      const cur = live.currentIndex;
      if (cur === from) live.currentIndex = at;
      else if (from < cur && at >= cur) live.currentIndex = cur - 1;
      else if (from > cur && at <= cur) live.currentIndex = cur + 1;
      touchSession();
    },

    hasWarmup(exIdx): boolean {
      const ex = get().data?.collections.live?.exercises[exIdx];
      return ex != null && ex.sets.some((st) => st.kind === SetKind.warmup);
    },

    addWarmupSets(exIdx): void {
      const d = get().data;
      const ex = d?.collections.live?.exercises[exIdx];
      if (d == null || ex == null) return;
      // Dart: a timed or cardio exercise gets no warm-up ramp.
      if (modeOf(d, ex.id) !== '') return;
      if (get().hasWarmup(exIdx)) return;
      const warm = warmupSetsFor(ex.sets, new Units(d.settings));
      if (warm.length === 0) return;
      ex.sets.unshift(...warm);
      touchSession();
    },

    removeWarmupSets(exIdx): void {
      const ex = get().data?.collections.live?.exercises[exIdx];
      if (ex == null) return;
      const keep = ex.sets.filter((st) => !(st.kind === SetKind.warmup && !st.done));
      if (keep.length === ex.sets.length) return;
      ex.sets.length = 0;
      ex.sets.push(...keep);
      touchSession();
    },



    toggleSet(exIdx, setIdx): void {
      const live = liveOf();
      const st = live?.exercises[exIdx]?.sets[setIdx];
      if (live == null || st == null) return;
      st.done = !st.done;
      if (st.done) {
        const chain = chainAt(live.exercises, exIdx);
        if (chain.length > 1) {
          // Dart _advanceChain: inside a superset, move straight to the next
          // linked exercise that still has work, and only rest once the round
          // is finished.
          const after = chain.filter((i) => i > exIdx && live.exercises[i]?.hasUndone === true);
          if (after.length > 0) {
            live.currentIndex = after[0]!;
            touchSession();
            return;
          }
          get().startRest();
          const left = chain.filter((i) => live.exercises[i]?.hasUndone === true);
          if (left.length > 0) {
            live.currentIndex = left[0]!;
          } else if (get().data?.settings.autoAdvance === true) {
            const next = pendingAfter(live, chain[chain.length - 1]!);
            if (next != null) live.currentIndex = next;
          }
          touchSession();
          return;
        }
        get().startRest();
        if (get().data?.settings.autoAdvance && !live.exercises[exIdx]?.hasUndone) {
          const next = pendingAfter(live, exIdx);
          if (next != null) live.currentIndex = next;
        }
      }
      touchSession();
    },

    setSessionReps(exIdx, setIdx, reps): void {
      const live = liveOf();
      if (live?.exercises[exIdx]?.sets[setIdx] == null) return;
      carry(
        live,
        exIdx,
        setIdx,
        (x) => x.reps,
        (x, v) => {
          x.reps = v;
        },
        Math.min(999, Math.max(0, Math.round(reps))),
      );
      touchSession();
    },

    setSessionWeightShown(exIdx, setIdx, shown): void {
      const d = get().data;
      const live = d?.collections.live;
      if (d == null || live?.exercises[exIdx]?.sets[setIdx] == null) return;
      const kg = new Units(d.settings).fromDisplayWeight(shown);
      carry(
        live,
        exIdx,
        setIdx,
        (x) => x.weight,
        (x, v) => {
          x.weight = v;
        },
        round3(Math.min(1000, Math.max(0, kg))),
      );
      touchSession();
    },

    bumpReps(exIdx, setIdx, delta): void {
      const st = liveOf()?.exercises[exIdx]?.sets[setIdx];
      if (st == null) return;
      carry(liveOf(), exIdx, setIdx, (x) => x.reps, (x, v) => { x.reps = v; }, Math.max(0, st.reps + delta));
      touchSession();
    },

    holdExIdx: -1,
    holdSetIdx: -1,
    holdTotal: 0,
    holdStartsAt: null,
    holdEndsAt: null,
    holdPaused: false,
    pausedLeadMs: 0,
    pausedEndMs: 0,

    startHold(exIdx, setIdx): void {
      const live = liveOf();
      const sets = live?.exercises[exIdx]?.sets;
      const st = sets?.[setIdx];
      if (st == null) return;
      const secs = Math.min(18000, Math.max(1, st.sec ?? 30));
      // Dart drops any running rest before the clock starts.
      if (live?.restRemaining != null) get().skipRest();
      const now = Date.now();
      const startsAt = new Date(now + HOLD_LEAD_IN * 1000);
      set({
        holdExIdx: exIdx,
        holdSetIdx: setIdx,
        holdTotal: secs,
        holdStartsAt: startsAt,
        holdEndsAt: new Date(startsAt.getTime() + secs * 1000),
        holdPaused: false,
        pausedLeadMs: 0,
        pausedEndMs: 0,
      });
      touchSession();
    },

    stopHold(): void {
      set({
        holdExIdx: -1,
        holdSetIdx: -1,
        holdTotal: 0,
        holdStartsAt: null,
        holdEndsAt: null,
        holdPaused: false,
      });
      touchSession();
    },

    /** Dart _finishHold: stop the clock, then tick the set it was running. */
    finishHold(): void {
      const g = get();
      const exIdx = g.holdExIdx;
      const setIdx = g.holdSetIdx;
      g.stopHold();
      const st = liveOf()?.exercises[exIdx]?.sets[setIdx];
      if (st == null || st.done) return;
      get().toggleSet(exIdx, setIdx);
    },

    completeHold(): void {
      const g = get();
      const exIdx = g.holdExIdx;
      const setIdx = g.holdSetIdx;
      const live = liveOf();
      const ex = live?.exercises[exIdx];
      // Dart banks the elapsed seconds on a cardio set before finishing.
      if (ex != null && exIdx >= 0 && holdLead(g) === 0) {
        const ran = g.holdTotal - (holdRemaining(g) ?? 0);
        const st = ex.sets[setIdx];
        if (st != null && ran > 0 && g.data != null && modeOf(g.data, ex.id) === 'cardio') st.sec = ran;
      }
      get().finishHold();
    },

    toggleHoldPause(): void {
      const g = get();
      const start = g.holdStartsAt;
      const end = g.holdEndsAt;
      if (start == null || end == null) return;
      const now = Date.now();
      if (g.holdPaused) {
        set({
          holdStartsAt: new Date(now + g.pausedLeadMs),
          holdEndsAt: new Date(now + g.pausedEndMs),
          holdPaused: false,
        });
      } else {
        set({
          pausedLeadMs: Math.max(0, start.getTime() - now),
          pausedEndMs: Math.max(0, end.getTime() - now),
          holdPaused: true,
        });
      }
      touchSession();
    },

    toggleCheckin(i): void {
      const d = get().data;
      // Dart canToggleDay: today or earlier only.
      if (d == null || i > todayIndex(d.settings.weekStartDay)) return;
      const day = dateForWeekday(d.settings.weekStartDay, i);
      // A day with a real session is already done; there is nothing to toggle.
      if (hasSessionOn(d.collections.sessions, day)) return;
      const id = dayId(day);
      const checkins = d.settings.checkins.includes(id)
        ? d.settings.checkins.filter((x) => x !== id)
        : [...d.settings.checkins, id];
      set({ data: { ...d, settings: { ...d.settings, checkins } } });
      schedulePersist();
      get().refreshAwards();
    },

    deleteSession(session): void {
      const d = get().data;
      if (d == null) return;
      const sessions = d.collections.sessions.filter((x) => x !== session);
      releaseLevel(d, session, session.exercises.map((e) => e.id));
      patchCollections({ sessions });
      set((st) => ({ sessionRev: st.sessionRev + 1 }));
      void get().persistNow();
    },

    setSessionDuration(session, seconds): void {
      const d = get().data;
      if (d == null || seconds < 0 || seconds === session.durationSec) return;
      if (!d.collections.sessions.includes(session)) return;
      session.durationSec = seconds;
      set((st) => ({ sessionRev: st.sessionRev + 1 }));
      void get().persistNow();
    },

    deleteLoggedExercise(session, exIdx): void {
      const d = get().data;
      const ex = session.exercises[exIdx];
      if (d == null || ex == null) return;
      session.exercises.splice(exIdx, 1);
      releaseLevel(d, session, [ex.id]);
      // Dart: a workout with nothing left in it goes too.
      if (session.exercises.length === 0) {
        patchCollections({ sessions: d.collections.sessions.filter((x) => x !== session) });
      }
      set((st) => ({ sessionRev: st.sessionRev + 1 }));
      void get().persistNow();
    },

    setLoggedReps(session, exIdx, setIdx, reps): void {
      const st = session.exercises[exIdx]?.sets[setIdx];
      if (st == null) return;
      session.exercises[exIdx]!.sets[setIdx] = new LoggedSet(
        Math.min(999, Math.max(0, Math.round(reps))), st.weight, st.kind, st.rpe, st.sec, st.km,
      );
      set((x) => ({ sessionRev: x.sessionRev + 1 }));
      void get().persistNow();
    },

    bumpLoggedReps(session, exIdx, setIdx, delta): void {
      const st = session.exercises[exIdx]?.sets[setIdx];
      if (st == null) return;
      get().setLoggedReps(session, exIdx, setIdx, st.reps + delta);
    },

    setLoggedWeight(session, exIdx, setIdx, kg): void {
      const st = session.exercises[exIdx]?.sets[setIdx];
      if (st == null) return;
      session.exercises[exIdx]!.sets[setIdx] = new LoggedSet(
        st.reps, Math.max(0, round3(kg)), st.kind, st.rpe, st.sec, st.km,
      );
      set((x) => ({ sessionRev: x.sessionRev + 1 }));
      void get().persistNow();
    },

    bumpLoggedWeight(session, exIdx, setIdx, dir): void {
      const d = get().data;
      const st = session.exercises[exIdx]?.sets[setIdx];
      if (d == null || st == null) return;
      const units = new Units(d.settings);
      const step = units.weightStep;
      // Dart snaps to the step first, so a 62.4 kg import lands on 62.5.
      const next = Math.round(units.toDisplayWeight(st.weight) / step) * step + dir * step;
      get().setLoggedWeight(session, exIdx, setIdx, units.fromDisplayWeight(Math.max(0, next)));
    },

    addLoggedSet(session, exIdx): void {
      const d = get().data;
      const ex = session.exercises[exIdx];
      if (d == null || ex == null) return;
      const last = ex.sets[ex.sets.length - 1];
      ex.sets.push(
        last != null
          ? new LoggedSet(last.reps, last.weight, last.kind, last.rpe, last.sec, last.km)
          : new LoggedSet(10, isRepsOnly(d, ex.id) ? 0 : 20),
      );
      set((x) => ({ sessionRev: x.sessionRev + 1 }));
      void get().persistNow();
    },

    removeLoggedSet(session, exIdx, setIdx): void {
      const ex = session.exercises[exIdx];
      if (ex == null || setIdx < 0 || setIdx >= ex.sets.length) return;
      ex.sets.splice(setIdx, 1);
      if (ex.sets.length === 0) {
        get().deleteLoggedExercise(session, exIdx);
        return;
      }
      set((x) => ({ sessionRev: x.sessionRev + 1 }));
      void get().persistNow();
    },

    sessionEditedRoutine(): boolean {
      const d = get().data;
      const live = liveOf() ?? get().finishedSession;
      const r = d?.collections.routines.find((x) => x.id === live?.routineId);
      if (d == null || live == null || r == null) return false;
      return savableForRoutine(d, live).join('|') !== r.exerciseIds.join('|');
    },

    saveSessionIntoRoutine(): void {
      const d = get().data;
      const live = liveOf() ?? get().finishedSession;
      const r = d?.collections.routines.find((x) => x.id === live?.routineId);
      if (d == null || live == null || r == null) return;

      // Dart: an exercise swapped in replaces the one it came from, rather
      // than being added beside it.
      const swaps = sessionSwaps(d, live, r.exerciseIds);
      for (const [from, to] of swaps) get().replaceRoutineExercise(r.id, from, to);

      const known = new Set(allExercises(d).map((e) => e.id));
      const exs = live.exercises.filter((e) => known.has(e.id) && !swaps.has(e.id));
      const kept = exs.map((e) => e.id);
      for (const id of [...r.exerciseIds]) {
        if (!kept.includes(id)) get().toggleRoutineExercise(r.id, id);
      }
      for (const ex of exs) {
        if (r.exerciseIds.includes(ex.id)) continue;
        get().toggleRoutineExercise(r.id, ex.id);
        if (ex.sets.length > 0) {
          const timed = modeOf(d, ex.id).length > 0;
          get().setPlannedSets(
            r.id,
            ex.id,
            ex.sets.map(
              (st) =>
                new PlannedSet(timed ? null : st.reps, st.weight > 0 ? st.weight : null, st.kind, st.sec, st.km),
            ),
          );
        }
      }
      // Dart rewrites the order to match the workout.
      r.exerciseIds.length = 0;
      r.exerciseIds.push(...kept);
      void get().persistNow();
      set((st) => ({ sessionRev: st.sessionRev + 1 }));
    },

    insertSet(exIdx, setIdx, set): void {
      const ex = liveOf()?.exercises[exIdx];
      if (ex == null) return;
      ex.sets.splice(Math.min(Math.max(setIdx, 0), ex.sets.length), 0, set);
      touchSession();
    },

    renameSession(session, name): void {
      const d = get().data;
      if (d == null || !d.collections.sessions.includes(session)) return;
      const clean = name.trim();
      const next = clean.length === 0 ? null : clean;
      if (next === session.name) return;
      session.name = next;
      void get().persistNow();
      set((st) => ({ sessionRev: st.sessionRev + 1 }));
    },

    nextRoutineToday(): Routine | null {
      const d = get().data;
      const live = d?.collections.live ?? get().finishedSession;
      if (d == null || live == null || live.manual) return null;
      for (const r of pendingRoutinesOn(d, new Date())) {
        if (r.id !== live.routineId && r.exerciseIds.length > 0) return r;
      }
      return null;
    },

    startNextRoutine(): void {
      const r = get().nextRoutineToday();
      if (r == null) return;
      // Dart saveAndExit: clear the finished one away first.
      get().dismissFinish();
      set({ finishedSession: null, finishedEntry: null });
      get().startRoutineSession(r.id);
    },

    resumeLoggedSession(session): void {
      const d = get().data;
      if (d == null) return;
      const live = d.collections.live;
      if (live != null && !live.complete) return;
      const sessions = d.collections.sessions.filter((x) => x !== session);
      const s = new WorkoutSession();
      s.loggedAt = session.date;
      // Dart: a workout from another day carries on as a manual one.
      s.manual = dayKey(session.date).getTime() !== dayKey(new Date()).getTime();
      s.routineId = session.routineId;
      s.name = session.name;
      s.exercises = session.exercises.map(
        (e) =>
          new SessionExercise(
            e.id,
            e.name,
            e.primary,
            e.sets.map((x) => new SessionSet(x.reps, x.weight, true, x.kind, x.rpe, x.sec, x.km)),
          ),
      );
      set((st) => ({
        data: { collections: { ...d.collections, sessions, live: s }, settings: d.settings },
        sessionStartedMs: s.manual ? null : Date.now() - session.durationSec * 1000,
        manualSec: s.manual ? session.durationSec : 0,
        sessionPaused: false,
        sessionPausedSec: 0,
        sessionLocked: false,
        finishedSession: null,
        finishedEntry: null,
        lastFinish: null,
        sessionRev: st.sessionRev + 1,
      }));
      get().setRoute('session', true);
      void get().persistNow();
    },

    saveSessionAsRoutine(name): string {
      const d = get().data;
      const live = liveOf() ?? get().finishedSession;
      if (d == null || live == null) return '';
      // Dart _savable: only exercises that still exist in the library.
      const known = new Set(allExercises(d).map((e) => e.id));
      const savable = live.exercises.filter((e) => known.has(e.id));
      if (savable.length === 0) return '';
      const id = get().createRoutine(name);
      for (const ex of savable) {
        get().toggleRoutineExercise(id, ex.id);
        if (ex.linkedNext) get().toggleChain(id, ex.id);
        // Dart _planFromSession: the sets you did become the plan. Reps are
        // dropped for clocked work, where seconds or distance carry it.
        if (ex.sets.length > 0) {
          const timed = modeOf(d, ex.id).length > 0;
          get().setPlannedSets(
            id,
            ex.id,
            ex.sets.map(
              (st) =>
                new PlannedSet(timed ? null : st.reps, st.weight > 0 ? st.weight : null, st.kind, st.sec, st.km),
            ),
          );
        }
      }
      live.routineId = id;
      touchSession();
      void get().persistNow();
      return id;
    },

    addExerciseToSession(id): void {
      const d = get().data;
      const live = liveOf();
      if (d == null || live == null) return;
      const ex = allExercises(d).find((e) => e.id === id);
      if (ex == null || live.exercises.some((e) => e.id === id)) return;
      // Dart lands it after the current superset chain, not at the end.
      const chain = chainAt(live.exercises, live.currentIndex);
      const at = chain.length === 0 ? live.exercises.length : (chain[chain.length - 1] as number) + 1;
      live.exercises.splice(at, 0, new SessionExercise(ex.id, ex.name, ex.primary, openingSets(d, id)));
      live.currentIndex = at;
      touchSession();
      void get().persistNow();
    },

    removeSessionExercise(exIdx): void {
      const live = liveOf();
      if (live == null || exIdx < 0 || exIdx >= live.exercises.length) return;
      live.exercises.splice(exIdx, 1);
      if (live.exercises.length === 0) {
        get().discardSession();
        return;
      }
      live.currentIndex = Math.min(Math.max(live.currentIndex, 0), live.exercises.length - 1);
      touchSession();
      void get().persistNow();
    },

    swapSessionExercise(exIdx, toId): void {
      const d = get().data;
      const live = liveOf();
      if (d == null || live == null || exIdx < 0 || exIdx >= live.exercises.length) return;
      const to = allExercises(d).find((e) => e.id === toId);
      if (to == null || live.exercises.some((e) => e.id === toId)) return;
      const from = live.exercises[exIdx]!;
      const left = from.sets.filter((st) => !st.done && st.counts).length;
      const started = from.sets.some((st) => st.done);
      const opening = openingSets(d, toId);
      const sets = left > 0 ? opening.slice(0, left) : opening;
      const next = new SessionExercise(to.id, to.name, to.primary, sets, from.linkedNext, from.swappedFrom ?? from.id);
      if (started) {
        // Dart keeps what you already did and puts the replacement after it.
        from.sets = from.sets.filter((st) => st.done);
        from.linkedNext = false;
        live.exercises.splice(exIdx + 1, 0, next);
        live.currentIndex = exIdx + 1;
      } else {
        live.exercises[exIdx] = next;
        live.currentIndex = exIdx;
      }
      touchSession();
      void get().persistNow();
    },

    setSessionSeconds(exIdx, setIdx, sec): void {
      carry(
        liveOf(), exIdx, setIdx,
        (x) => x.sec, (x, v) => { x.sec = v; },
        Math.min(24 * 3600, Math.max(0, Math.round(sec))),
      );
      touchSession();
    },

    bumpSessionSeconds(exIdx, setIdx, delta): void {
      const st = liveOf()?.exercises[exIdx]?.sets[setIdx];
      if (st == null) return;
      // Dart snaps to the step before stepping, so 47s +15 lands on 60.
      const step = Math.abs(delta);
      const snapped = Math.round((st.sec ?? 0) / step) * step + delta;
      get().setSessionSeconds(exIdx, setIdx, snapped < 0 ? 0 : snapped);
    },

    setSessionDistanceShown(exIdx, setIdx, shown): void {
      const d = get().data;
      if (d == null) return;
      const km = new Units(d.settings).fromDisplayKm(shown);
      carry(
        liveOf(), exIdx, setIdx,
        (x) => x.km, (x, v) => { x.km = v; },
        round3(Math.min(1000, Math.max(0, km))),
      );
      touchSession();
    },

    bumpSessionDistance(exIdx, setIdx, dir): void {
      const d = get().data;
      const st = liveOf()?.exercises[exIdx]?.sets[setIdx];
      if (d == null || st == null) return;
      const units = new Units(d.settings);
      const shown = units.toDisplayKm(st.km ?? 0);
      const next = (Math.round(shown / units.distanceStep) + dir) * units.distanceStep;
      get().setSessionDistanceShown(exIdx, setIdx, next < 0 ? 0 : next);
    },

    bumpWeight(exIdx, setIdx, deltaSteps): void {
      const st = liveOf()?.exercises[exIdx]?.sets[setIdx];
      if (st == null) return;
      carry(
        liveOf(), exIdx, setIdx,
        (x) => x.weight, (x, v) => { x.weight = v; },
        Math.max(0, round3(st.weight + deltaSteps * weightStepKg())),
      );
      touchSession();
    },

    cycleSetKind(exIdx, setIdx): void {
      const set = liveOf()?.exercises[exIdx]?.sets[setIdx];
      if (set == null) return;
      const order = [SetKind.normal, SetKind.warmup, SetKind.drop, SetKind.failure, SetKind.restPause];
      const at = order.indexOf(set.kind);
      set.kind = order[(at + 1) % order.length] ?? SetKind.normal;
      touchSession();
    },
    setSetKind(exIdx, setIdx, kind): void {
      const set = liveOf()?.exercises[exIdx]?.sets[setIdx];
      if (set == null) return;
      set.kind = kind;
      touchSession();
    },

    setSetRpe(exIdx, setIdx, rpe): void {
      const set = liveOf()?.exercises[exIdx]?.sets[setIdx];
      if (set == null) return;
      set.rpe = rpe == null ? null : Math.min(10, Math.max(1, rpe));
      touchSession();
    },

    addSet(exIdx): void {
      const e = liveOf()?.exercises[exIdx];
      if (e == null) return;
      const last = e.sets[e.sets.length - 1];
      e.sets.push(last != null ? last.copy(false) : new SessionSet(10, 20, false));
      touchSession();
    },

    removeSet(exIdx, setIdx): SessionSet | null {
      const e = liveOf()?.exercises[exIdx];
      if (e == null || setIdx < 0 || setIdx >= e.sets.length) return null;
      const [gone] = e.sets.splice(setIdx, 1);
      touchSession();
      return gone ?? null;
    },

    goToExercise(i): void {
      const live = liveOf();
      if (live == null || i < 0 || i >= live.exercises.length) return;
      live.currentIndex = i;
      touchSession();
    },
    nextExercise(): void {
      const live = liveOf();
      if (live == null) return;
      live.currentIndex = Math.min(live.currentIndex + 1, live.exercises.length - 1);
      touchSession();
    },
    prevExercise(): void {
      const live = liveOf();
      if (live == null) return;
      live.currentIndex = Math.max(live.currentIndex - 1, 0);
      touchSession();
    },
    goNextPending(): void {
      const live = liveOf();
      if (live == null) return;
      const next = pendingAfter(live, live.currentIndex);
      if (next == null) get().nextExercise();
      else get().goToExercise(next);
    },

    startRest(): void {
      const data = get().data;
      const live = data?.collections.live;
      if (data == null || live == null) return;
      const idx = Math.min(Math.max(live.currentIndex, 0), Math.max(live.exercises.length - 1, 0));
      const exId = live.exercises[idx]?.id ?? '';
      const sec = data.settings.exerciseRest[exId] ?? data.settings.restSeconds;
      live.restFrozen = null;
      if (sec <= 0) {
        live.clearRest();
        set({ restTotalSec: 0 });
      } else {
        live.restEndsAt = new Date(Date.now() + sec * 1000);
        set({ restTotalSec: sec });
      }
      touchSession();
    },
    skipRest(): void {
      const live = liveOf();
      if (live == null) return;
      live.clearRest();
      touchSession();
    },
    nudgeRest(seconds): void {
      const live = liveOf();
      const left = live?.restRemaining;
      if (live == null || left == null) return;
      const next = Math.min(Math.max(left + seconds, 5), 600);
      live.restEndsAt = new Date(Date.now() + next * 1000);
      set((st) => ({ restTotalSec: Math.max(st.restTotalSec, next) }));
      touchSession();
    },

    finishSession(): void {
      const data = get().data;
      const live = data?.collections.live;
      if (data == null || live == null) return;
      const entry = finishToLoggedSession(live, get().sessionElapsedSec());
      const sessions = entry
        ? [...data.collections.sessions, entry].sort((a, b) => a.date.getTime() - b.date.getTime())
        : data.collections.sessions;
      const nextData = {
        collections: { ...data.collections, sessions, live: null },
        settings: data.settings,
      };
      // Dart _offerLevelUp: look for a step up this workout earned, and
      // keep it quiet for a week once it has been offered.
      const offer = entry == null ? null : offerLevelUp(nextData, entry);
      if (offer != null) {
        const now = Date.now();
        nextData.settings.levelSeen = {
          ...nextData.settings.levelSeen,
          [offer.from]: now + LEVEL_QUIET_MS,
        };
        nextData.settings.levelShown = {
          ...nextData.settings.levelShown,
          [offer.from]: [entry!.date.getTime(), offer.quietBefore],
        };
      }
      set((st) => ({
        data: nextData,
        sessionStartedMs: null,
        restTotalSec: 0,
        sessionPaused: false,
        sessionPausedSec: 0,
        sessionLocked: false,
        manualSec: 0,
        levelUp: offer,
        finishedSession: entry ? live : null,
        finishedEntry: entry,
        sessionRev: st.sessionRev + 1,
        lastFinish: entry ? summarizeFinish(nextData, entry) : null,
      }));
      get().refreshAwards();
      get().setRoute(entry ? 'finish' : 'home', true);
      void get().persistNow();
    },

    levelUpInRoutine(): boolean {
      const d = get().data;
      const l = get().levelUp;
      const rid = d?.collections.sessions[d.collections.sessions.length - 1]?.routineId ?? '';
      const r = d?.collections.routines.find((x) => x.id === rid) ?? null;
      return (
        l != null && r != null && r.exerciseIds.includes(l.from) && !r.exerciseIds.includes(l.to)
      );
    },

    levelUpSwap(): string | null {
      const d = get().data;
      const l = get().levelUp;
      if (d == null || l == null || !get().levelUpInRoutine()) return null;
      const rid = d.collections.sessions[d.collections.sessions.length - 1]?.routineId ?? '';
      const r = d.collections.routines.find((x) => x.id === rid);
      if (r == null) return null;
      get().replaceRoutineExercise(r.id, l.from, l.to);
      set({ levelUp: null });
      void get().persistNow();
      return routineTitle(r, '');
    },

    levelUpLater(): void {
      const d = get().data;
      const l = get().levelUp;
      if (d == null || l == null) return;
      const levelSeen = { ...d.settings.levelSeen, [l.from]: Date.now() + LEVEL_LATER_MS };
      const levelShown = { ...d.settings.levelShown };
      delete levelShown[l.from];
      patchSettings({ levelSeen, levelShown });
      set({ levelUp: null });
      void get().persistNow();
    },

    levelUpStay(): (() => void) | null {
      const d = get().data;
      const l = get().levelUp;
      if (d == null || l == null) return null;
      patchSettings({ levelStay: [...d.settings.levelStay, l.from] });
      set({ levelUp: null });
      void get().persistNow();
      // Dart hands back an undo for the toast.
      return () => {
        const cur = get().data;
        if (cur == null) return;
        patchSettings({ levelStay: cur.settings.levelStay.filter((x) => x !== l.from) });
        set({ levelUp: l });
        void get().persistNow();
      };
    },

    /** Dart parkSession: leave the session route but keep the workout alive. */
    stepOutOfSession(): void {
      if (get().route !== 'session') return;
      set({ route: 'home', routeStack: [] });
    },

    discardSession(): void {
      const data = get().data;
      if (data == null) return;
      set((st) => ({
        data: { collections: { ...data.collections, live: null }, settings: data.settings },
        sessionStartedMs: null,
        restTotalSec: 0,
        sessionRev: st.sessionRev + 1,
      }));
      get().setRoute('home', true);
      void get().persistNow();
    },

    activeRoutineId: null,
    goRoutines(): void {
      get().pushRoute('routines');
    },
    createRoutine(name = ''): string {
      const data = get().data;
      if (data == null) return '';
      const id = `r${Date.now()}-${routineSeq++}`;
      data.collections.routines.push(new Routine(id, name.trim(), []));
      commitRoutines();
      get().refreshAwards();
      return id;
    },
    newRoutine(): void {
      const id = get().createRoutine('');
      if (id.length > 0) get().openRoutine(id);
    },
    openRoutine(id): void {
      set({ activeRoutineId: id });
      get().pushRoute('routine-edit');
    },
    closeRoutineEdit(): void {
      get().popRoute('routines');
    },
    renameRoutine(id, name): void {
      const r = routineOf(id);
      if (r == null) return;
      r.name = name.trim();
      commitRoutines();
    },
    deleteRoutine(id): void {
      const data = get().data;
      if (data == null) return;
      const routines = data.collections.routines.filter((r) => r.id !== id);
      const weeklyPlan: Record<number, string> = {};
      for (const [k, v] of Object.entries(data.settings.weeklyPlan)) {
        if (v !== id) weeklyPlan[Number(k)] = v;
      }
      set((st) => ({
        data: { collections: { ...data.collections, routines }, settings: { ...data.settings, weeklyPlan } },
        activeRoutineId: st.activeRoutineId === id ? null : st.activeRoutineId,
      }));
      schedulePersist();
    },
    duplicateRoutine(id): void {
      const data = get().data;
      const src = routineOf(id);
      if (data == null || src == null) return;
      const newId = `r${Date.now()}-${routineSeq++}`;
      data.collections.routines.push(cloneRoutine(src, newId));
      commitRoutines();
    },
    replaceRoutineExercise(routineId, from, to): void {
      const r = get().data?.collections.routines.find((x) => x.id === routineId);
      if (r == null) return;
      const at = r.exerciseIds.indexOf(from);
      if (at < 0 || r.exerciseIds.includes(to)) return;
      r.exerciseIds[at] = to;
      const sets = r.sets[from];
      if (sets != null) {
        delete r.sets[from];
        r.sets[to] = sets;
      }
      const plan = r.plan[from];
      if (plan != null) {
        delete r.plan[from];
        // Dart keeps only the shape of the plan - the new exercise seeds its
        // own reps and weights from its own history.
        r.plan[to] = plan.map((x) => new PlannedSet(null, null, x.kind));
      }
      const rest = r.rest[from];
      if (rest != null) {
        delete r.rest[from];
        r.rest[to] = rest;
      }
      if (r.chained.delete(from)) r.chained.add(to);
      touchSession();
    },

    deleteBodyweight(entry): void {
      const d = get().data;
      if (d == null) return;
      const kept = d.collections.bodyweight.filter((e) => e !== entry);
      if (kept.length === d.collections.bodyweight.length) return;
      patchCollections({ bodyweight: kept });
      // Dart follows the newest reading, so dropping the latest one moves
      // the profile weight back to the one before it.
      const latest = kept[kept.length - 1];
      if (latest != null) d.collections.profile.weightKg = latest.kg;
    },

    assignRoutineToDay(weekday, routineId): void {
      const d = get().data;
      if (d == null) return;
      // Dart clears the extras for that day whichever way this goes.
      const planExtras = { ...d.settings.planExtras };
      delete planExtras[weekday];
      const weeklyPlan = { ...d.settings.weeklyPlan };
      if (routineId == null) delete weeklyPlan[weekday];
      else weeklyPlan[weekday] = routineId;
      patchSettings({ weeklyPlan, planExtras });
    },

    renameGroup(from, to): void {
      const d = get().data;
      if (d == null) return;
      const clean = to.trim();
      for (const r of d.collections.routines) {
        if (r.group === from) r.group = clean;
      }
      void get().persistNow();
      set((st) => ({ sessionRev: st.sessionRev + 1 }));
    },

    deleteGroup(name): void {
      const d = get().data;
      if (d == null || name === '') return;
      const gone = new Set(
        d.collections.routines.filter((r) => r.group === name).map((r) => r.id),
      );
      if (gone.size === 0) return;
      // Dart drops them from the week as well as the list.
      const weeklyPlan = { ...d.settings.weeklyPlan };
      for (const [wd, id] of Object.entries(weeklyPlan)) {
        if (gone.has(id)) delete weeklyPlan[Number(wd)];
      }
      const planExtras: Record<number, string[]> = {};
      for (const [wd, ids] of Object.entries(d.settings.planExtras)) {
        const kept = ids.filter((id) => !gone.has(id));
        if (kept.length > 0) planExtras[Number(wd)] = kept;
      }
      patchCollections({ routines: d.collections.routines.filter((r) => !gone.has(r.id)) });
      patchSettings({ weeklyPlan, planExtras });
    },

    toggleMultiPlan(): void {
      const d = get().data;
      if (d == null) return;
      patchSettings({ multiPlan: !d.settings.multiPlan });
    },

    addToRoutineAndEdit(routineId, exId): void {
      const id = routineId ?? get().createRoutine();
      const routine = get().data?.collections.routines.find((r) => r.id === id);
      if (routine != null && !routine.exerciseIds.includes(exId)) {
        get().toggleRoutineExercise(id, exId);
      }
      set({ activeRoutineId: id });
      get().pushRoute('routine-edit');
    },

    toggleRoutineExercise(routineId, exId): void {
      const r = routineOf(routineId);
      if (r == null) return;
      const at = r.exerciseIds.indexOf(exId);
      if (at >= 0) {
        r.exerciseIds.splice(at, 1);
        delete r.sets[exId];
        delete r.plan[exId];
        delete r.rest[exId];
        r.chained.delete(exId);
      } else {
        r.exerciseIds.push(exId);
      }
      commitRoutines();
    },
    setRoutineSetCount(routineId, exId, n): void {
      const r = routineOf(routineId);
      if (r == null || !r.exerciseIds.includes(exId)) return;
      r.sets[exId] = Math.min(Math.max(n, 1), 12);
      commitRoutines();
    },
    bumpRoutineSets(routineId, exId, delta): void {
      const r = routineOf(routineId);
      if (r == null || !r.exerciseIds.includes(exId)) return;
      r.sets[exId] = Math.min(Math.max(routineSets(r, exId) + delta, 1), 12);
      commitRoutines();
    },
    togglePlanDay(weekday, routineId): void {
      const data = get().data;
      if (data == null) return;
      // Dart: with multi-plan off this is just assign-or-clear.
      if (!data.settings.multiPlan) {
        const on = planIdsOn(data, weekday).includes(routineId);
        get().assignRoutineToDay(weekday, on ? null : routineId);
        return;
      }
      // With it on, the day holds a main routine and a list of extras: the
      // main one dropping promotes the first extra, and a routine already
      // in the list comes back out of it.
      const weeklyPlan = { ...data.settings.weeklyPlan };
      const extras = [...(data.settings.planExtras[weekday] ?? [])];
      if (weeklyPlan[weekday] === routineId) {
        const next = extras.shift();
        if (next == null) delete weeklyPlan[weekday];
        else weeklyPlan[weekday] = next;
      } else {
        const at = extras.indexOf(routineId);
        if (at >= 0) extras.splice(at, 1);
        else if (weeklyPlan[weekday] == null) weeklyPlan[weekday] = routineId;
        else extras.push(routineId);
      }
      const planExtras = { ...data.settings.planExtras };
      if (extras.length === 0) delete planExtras[weekday];
      else planExtras[weekday] = extras;
      patchSettings({ weeklyPlan, planExtras });
    },
    startRoutineSession(routineId, on): void {
      const data = get().data;
      const r = routineOf(routineId);
      if (data == null || r == null) return;
      const live = buildRoutineSession(data, r);
      if (live.exercises.length === 0) return;
      // Dart _beginSession: a day stamps it at noon and marks it manual.
      const day = on ?? get().logDay;
      if (day != null) {
        live.loggedAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
        live.manual = true;
      }
      set((st) => ({
        data: { collections: { ...data.collections, live }, settings: data.settings },
        sessionStartedMs: day == null ? Date.now() : null,
        logDay: null,
        manualSec: 0,
        sessionPaused: false,
        sessionPausedSec: 0,
        sessionLocked: false,
        sessionRev: st.sessionRev + 1,
      }));
      get().pushRoute('session');
      if (data.settings.startCountdown && day == null) set({ countdownUntil: Date.now() + 3000 });
      schedulePersist();
    },
    importPlan(text): { routines: number; added: number; missed: string[] } {
      const data = get().data;
      if (data == null) return { routines: 0, added: 0, missed: [] };
      const plans = parsePlan(text);
      const summary = previewPlan(plans);
      const made: Routine[] = [];
      const weeklyPlan = { ...data.settings.weeklyPlan };
      for (const plan of plans) {
        const ids: string[] = [];
        const planned: Record<string, PlannedSet[]> = {};
        const chained = new Set<string>();
        for (const item of plan.items) {
          const ex = resolvePlanItemExercise(item);
          if (ex == null) continue;
          if (!ids.includes(ex.id)) ids.push(ex.id);
          const sets = plannedSetsFromItem(item);
          if (sets.length > 0) planned[ex.id] = sets;
          if (item.superset) chained.add(ex.id); // links to the next exercise
        }
        if (ids.length === 0) continue;
        const id = newId('r');
        made.push(new Routine(id, plan.name.trim() || 'Imported routine', ids, {}, chained, planned, {}, plan.group));
        for (const day of plan.days) weeklyPlan[day] = id;
      }
      if (made.length > 0) {
        set({
          data: {
            collections: { ...data.collections, routines: [...data.collections.routines, ...made] },
            settings: { ...data.settings, weeklyPlan },
          },
        });
        schedulePersist();
      }
      return summary;
    },

    data: null,
    rawDoc: {},

    async init(blob): Promise<void> {
      storage = blob;
      const raw = await blob.load();
      let doc: Json = {};
      if (raw != null && raw.length > 0) {
        try {
          const parsed: unknown = JSON.parse(raw);
          if (parsed != null && typeof parsed === 'object' && !Array.isArray(parsed)) doc = parsed as Json;
        } catch {
          doc = {};
        }
      }
      // Nothing of ours yet? On Android the Flutter build may have left its own
      // document behind under the same package id — adopt it rather than
      // starting the user from scratch. Read-only: the Flutter file is left be.
      let adopted = false;
      if (Object.keys(doc).length === 0) {
        const legacy = await readLegacyFlutterDoc();
        if (looksWorthImporting(legacy)) {
          doc = legacy as Json;
          adopted = true;
        }
      }

      const loaded = loadGymData(doc);
      setLocale(loaded.settings.language);
      set({ rawDoc: doc, data: loaded, adoptedLegacyData: adopted });
      // Dart init: catch up silently, then queue anything still unseen.
      get().refreshAwards(true);
      const after = get().data;
      set({
        pendingAwards:
          after?.settings.gamification === true
            ? kAwardOrder.filter(
                (a) => after.settings.awards[a] != null && !after.settings.awardsSeen.includes(a),
              )
            : [],
      });
      // write our own copy straight away, so the adoption survives even if the
      // Flutter prefs file is later cleared.
      if (adopted) void get().persistNow();
    },

    async persistNow(skipSyncHook = false): Promise<void> {
      if (timer != null) {
        clearTimeout(timer);
        timer = null;
      }
      const { data, rawDoc } = get();
      if (data == null || storage == null) return;
      const doc = saveGymData(rawDoc, data);
      set({ rawDoc: doc });
      await storage.save(JSON.stringify(finite(doc)));
      if (!skipSyncHook) {
        onPersistHook?.();
      }
    },

    applyCloudSync(payload, fallbackName): void {
      const { data, rawDoc } = get();
      if (data == null) return;

      const localProfile = data.collections.profile;
      let nextProfile = localProfile;
      if (payload.profile && typeof payload.profile === 'object') {
        const cloudProfileJson = payload.profile as Json;
        const resolvedName =
          typeof cloudProfileJson['name'] === 'string' && cloudProfileJson['name'].trim().length > 0
            ? (cloudProfileJson['name'] as string)
            : localProfile.name === 'InlitX' && fallbackName
              ? fallbackName
              : localProfile.name;

        nextProfile = Profile.fromJson({
          ...localProfile.toJson(),
          ...cloudProfileJson,
          name: resolvedName,
          photo: localProfile.photo,
          banner: localProfile.banner,
        });
      } else if (localProfile.name === 'InlitX' && fallbackName) {
        nextProfile = Profile.fromJson({
          ...localProfile.toJson(),
          name: fallbackName,
        });
      }

      let nextSettings = data.settings;
      if (payload.settings && typeof payload.settings === 'object') {
        const mergedSettingsDoc: Json = {
          ...saveSettings({}, data.settings),
          ...(payload.settings as Json),
        };
        nextSettings = loadSettings(mergedSettingsDoc);
        setLocale(nextSettings.language);
      }

      const mergeByKey = <T>(
        localItems: T[],
        cloudRaw: Array<Record<string, unknown>> | undefined,
        fromJson: (j: Json) => T,
        getKey: (item: T) => string,
      ): T[] => {
        if (!Array.isArray(cloudRaw)) return localItems;
        const cloudItems = cloudRaw.map((item) => fromJson(item as Json));
        const cloudKeys = new Set(cloudItems.map(getKey));
        const localOnly = localItems.filter((item) => !cloudKeys.has(getKey(item)));
        return [...cloudItems, ...localOnly];
      };

      const nextData: GymData = {
        settings: nextSettings,
        collections: {
          ...data.collections,
          profile: nextProfile,
          sessions: mergeByKey(
            data.collections.sessions,
            payload.sessions,
            (j) => LoggedSession.fromJson(j),
            (s) => (s.toJson()['id'] as string | undefined) ?? s.date.toISOString(),
          ),
          routines: mergeByKey(
            data.collections.routines,
            payload.routines,
            (j) => Routine.fromJson(j),
            (r) => r.id,
          ),
          custom: mergeByKey(
            data.collections.custom,
            payload.custom,
            (j) => Exercise.fromJson(j),
            (e) => e.id,
          ),
          places: mergeByKey(
            data.collections.places,
            payload.places,
            (j) => GymPlace.fromJson(j),
            (p) => p.id,
          ),
          bodyweight: mergeByKey(
            data.collections.bodyweight,
            payload.bodyweight,
            (j) => BodyweightEntry.fromJson(j),
            (b) => (b.toJson()['id'] as string | undefined) ?? b.date.toISOString(),
          ),
          measures: mergeByKey(
            data.collections.measures,
            payload.measures,
            (j) => BodyMeasure.fromJson(j),
            (m) => (m.toJson()['id'] as string | undefined) ?? `${m.date.toISOString()}_${m.key}`,
          ),
          notes: mergeByKey(
            data.collections.notes,
            payload.notes,
            (j) => GymNote.fromJson(j),
            (n) => n.id,
          ),
          // Strictly preserve local-only media & live workout
          shots: data.collections.shots,
          moments: data.collections.moments,
          live: data.collections.live,
        },
      };

      const nextDoc = saveGymData(rawDoc, nextData);
      set({ data: nextData, rawDoc: nextDoc });
      void get().persistNow(true);
    },

    setUnits(units): void {
      patchSettings({ units });
    },
    // Dart setHeatTone: the ramp the activity map and the body map paint with.
    setHeatTone(tone): void {
      patchSettings({ heatTone: tone });
    },
    hasSecondaryOverride(id): boolean {
      const data = get().data;
      return data != null && Object.prototype.hasOwnProperty.call(data.settings.secondaryOverride, id);
    },

    setSecondary(id, muscles): void {
      const data = get().data;
      if (data == null) return;
      const ex = allExercises(data).find((e) => e.id === id);
      if (ex == null) return;
      const clean = cleanSecondary(ex.primary, muscles);
      const i = data.collections.custom.findIndex((e) => e.id === id);
      if (i >= 0) {
        const own = data.collections.custom[i];
        if (own != null) data.collections.custom[i] = own.copyWith({ secondary: clean });
      } else {
        // Dart: an override that matches the catalog again is removed, not
        // stored, so the document never carries a no-op.
        const base = kExercises.find((e) => e.id === id);
        if (base == null) return;
        const same = cleanSecondary(base.primary, base.secondary);
        const next = { ...data.settings.secondaryOverride };
        if (clean.length === same.length && clean.every((m) => same.includes(m))) delete next[id];
        else next[id] = clean;
        patchSettings({ secondaryOverride: next });
        return;
      }
      set({ sessionRev: get().sessionRev + 1 });
      schedulePersist();
    },

    resetSecondary(id): void {
      const data = get().data;
      if (data == null) return;
      if (!Object.prototype.hasOwnProperty.call(data.settings.secondaryOverride, id)) return;
      const next = { ...data.settings.secondaryOverride };
      delete next[id];
      patchSettings({ secondaryOverride: next });
    },

    setThemePref(pref): void {
      patchSettings({ themePref: pref });
    },
    setRestSeconds(seconds): void {
      patchSettings({ restSeconds: seconds });
    },
    completeOnboarding(): void {
      patchSettings({ onboarded: true });
      get().refreshAwards();
    },
    toggleFavorite(id): void {
      const data = get().data;
      if (data == null) return;
      const favorites = { ...data.settings.favorites, [id]: !data.settings.favorites[id] };
      patchSettings({ favorites });
    },
    addBodyweight(kg): void {
      const data = get().data;
      if (data == null || kg <= 0) return;
      const list = [...data.collections.bodyweight, new BodyweightEntry(new Date(), round3(kg))].sort(
        (a, b) => a.date.getTime() - b.date.getTime(),
      );
      const latest = list[list.length - 1];
      const profile = data.collections.profile;
      if (latest) profile.weightKg = latest.kg;
      set({
        data: { collections: { ...data.collections, bodyweight: list }, settings: data.settings },
      });
      schedulePersist();
    },

    countdownUntil: null,
    clearCountdown(): void {
      set({ countdownUntil: null });
    },
    lastFinish: null,
    finishedSession: null,
    finishedEntry: null,
    /** Dart saveAndExit: clear the finished workout and everything it left. */
    dismissFinish(): void {
      set({
        lastFinish: null,
        finishedSession: null,
        finishedEntry: null,
        levelUp: null,
        sessionStartedMs: null,
        sessionPaused: false,
        sessionPausedSec: 0,
        sessionLocked: false,
        manualSec: 0,
        logDay: null,
        selectedMuscles: [],
        sessionPicks: [],
        pickSeed: [],
        trainKind: null,
        trainStep: 'select',
        compareFromId: null,
        compareToId: null,
      });
      get().setRoute('home', true);
    },

    goMeasures(): void {
      get().pushRoute('measures');
    },
    addMeasure(key, shown): void {
      const data = get().data;
      if (data == null || !kMeasureKeys.includes(key as never) || shown <= 0) return;
      const raw = round1(new Measures(data.settings).fromDisplayMeasure(key, shown));
      const when = new Date();
      const today = dayKey(when).getTime();
      const measures = data.collections.measures.filter(
        (m) => !(m.key === key && dayKey(m.date).getTime() === today),
      );
      measures.push(new BodyMeasure(when, key, raw));
      set({ data: { collections: { ...data.collections, measures }, settings: data.settings } });
      schedulePersist();
    },
    deleteMeasure(measure): void {
      const data = get().data;
      if (data == null) return;
      const measures = data.collections.measures.filter((m) => m !== measure);
      set({ data: { collections: { ...data.collections, measures }, settings: data.settings } });
      schedulePersist();
    },

    // --- preferences (full settings) + profile hub ---
    goPreferences(): void {
      get().pushRoute('preferences');
    },
    goLanguage(): void {
      get().pushRoute('language');
    },
    setLanguage(code): void {
      const lang = LOCALES[code] != null ? code : 'en';
      setLocale(lang);
      patchSettings({ language: lang });
    },
    updateSettings(patch): void {
      patchSettings(patch);
    },
    updateProfile(patch): void {
      patchProfile(patch);
    },
    goAbout(): void {
      get().pushRoute('about');
    },
    toggleGamification(): void {
      const d = get().data;
      if (d == null) return;
      const on = !d.settings.gamification;
      // Dart: switching medals off marks everything already won as seen and
      // drops the queue, so turning them back on does not replay old wins.
      const settings = on
        ? { ...d.settings, gamification: true }
        : {
            ...d.settings,
            gamification: false,
            awardsSeen: [...new Set([...d.settings.awardsSeen, ...Object.keys(d.settings.awards)])],
          };
      set({ data: { ...d, settings }, pendingAwards: on ? get().pendingAwards : [] });
      schedulePersist();
    },

    goAwards(): void {
      get().pushRoute('awards');
    },
    refreshAwards(silent = false): void {
      const d = get().data;
      if (d == null) return;
      const gamification = d.settings.gamification;
      const awards = { ...d.settings.awards };
      const seen = [...d.settings.awardsSeen];
      const pending = [...get().pendingAwards];
      let won = false;

      for (const id of kAwardOrder) {
        if (awards[id] != null) continue;
        const value = awardValueFor(d, awardMetric(id));
        if (!hasAward(value, id)) continue;
        awards[id] = new Date();
        // Dart: with gamification off the award is silently marked seen.
        if (!gamification) seen.push(id);
        else if (!silent && !pending.includes(id)) pending.push(id);
        won = true;
      }

      if (!won) return;
      set({
        data: { ...d, settings: { ...d.settings, awards, awardsSeen: seen } },
        pendingAwards: pending,
      });
      schedulePersist();
    },

    nextCelebration(): AwardId | null {
      if (get().data?.settings.gamification !== true) return null;
      return get().pendingAwards[0] ?? null;
    },

    celebrationShown(): void {
      const pending = [...get().pendingAwards];
      const first = pending.shift();
      if (first == null) return;
      const d = get().data;
      if (d == null) return;
      set({
        data: { ...d, settings: { ...d.settings, awardsSeen: [...d.settings.awardsSeen, first] } },
        pendingAwards: pending,
      });
      schedulePersist();
    },

    markAwardsSeen(): void {
      const data = get().data;
      if (data == null) return;
      patchSettings({ awardsSeen: Object.keys(data.settings.awards) });
    },
    goPlaces(): void {
      get().pushRoute('places');
    },
    goTools(): void {
      get().pushRoute('tools');
    },
    goNotes(exerciseId = ''): void {
      set({ noteDraftExerciseId: exerciseId });
      get().pushRoute('notes');
    },
    goTimeline(): void {
      get().pushRoute('timeline');
    },
    goCompare(): void {
      // Dart goCompare: no pair, no screen. The ids are only filled when
      // unset and the pose only moves when it is not in the pair.
      const data = get().data;
      if (data == null) return;
      const seed = seedCompare(data.collections.shots, {
        fromId: get().compareFromId,
        toId: get().compareToId,
        pose: get().comparePose,
      });
      if (seed == null) return;
      set({ compareFromId: seed.fromId, compareToId: seed.toId, comparePose: seed.pose });
      get().pushRoute('compare');
    },
    setCompareFrom(id): void {
      set({ compareFromId: id });
    },
    setCompareTo(id): void {
      set({ compareToId: id });
    },
    setComparePose(pose): void {
      set({ comparePose: pose });
    },
    goMoments(): void {
      get().clearMomentPicks();
      get().pushRoute('moments');
    },
    goAiPlan(): void {
      get().pushRoute('ai-plan');
    },

    // --- notes (journal) ---
    activeNoteId: null,
    noteDraftExerciseId: '',
    noteDraftDate: null,
    noteDraftKind: 0,
    openNoteEditor(opts = {}): void {
      const data = get().data;
      const existing = opts.id != null ? (data?.collections.notes.find((n) => n.id === opts.id) ?? null) : null;
      // Dart _dayKey: a new note lands on the day you picked, else today.
      const picked = opts.date ?? new Date();
      set({
        activeNoteId: existing?.id ?? null,
        noteDraftExerciseId: existing?.exerciseId ?? opts.exerciseId ?? '',
        noteDraftDate: existing?.date ?? new Date(picked.getFullYear(), picked.getMonth(), picked.getDate()),
        noteDraftKind: existing?.kind ?? opts.kind ?? 0,
      });
      get().pushRoute('note-edit');
    },
    closeNoteEditor(): void {
      set({ activeNoteId: null });
      get().popRoute();
    },
    saveNote({ id = null, exerciseId, kind, text }): void {
      const data = get().data;
      if (data == null) return;
      const body = text.trim();
      if (body.length === 0) return;
      const notes = [...data.collections.notes];
      const idx = id == null ? -1 : notes.findIndex((n) => n.id === id);
      if (idx < 0) {
        // Dart: a new note lands on the day the editor was opened for.
        notes.push(
          new GymNote(newId('n'), exerciseId, dayKey(get().noteDraftDate ?? new Date()), kind, body, [], new Date()),
        );
      } else {
        const old = notes[idx]!;
        notes[idx] = new GymNote(old.id, exerciseId, dayKey(old.date), kind, body, old.media, old.createdAt);
      }
      patchCollections({ notes });
    },
    deleteNote(id): void {
      const data = get().data;
      if (data == null) return;
      patchCollections({ notes: data.collections.notes.filter((n) => n.id !== id) });
    },

    // --- places ---
    addPlace(name): string {
      const data = get().data;
      if (data == null) return '';
      const clean = name.trim();
      if (clean.length === 0) return '';
      const id = newId('p');
      patchCollections({ places: [...data.collections.places, new GymPlace(id, clean, new Set(['Bodyweight']))] });
      return id;
    },
    addPresetPlace(preset, name): string {
      const data = get().data;
      if (data == null) return '';
      const clean = name.trim();
      if (clean.length === 0) return '';
      const id = newId('p');
      const gear = new Set<string>(kPlacePresetGear[preset] ?? ['Bodyweight']);
      patchCollections({ places: [...data.collections.places, new GymPlace(id, clean, gear)] });
      return id;
    },
    renamePlace(id, name): void {
      const data = get().data;
      if (data == null) return;
      const clean = name.trim();
      if (clean.length === 0) return;
      patchCollections({
        places: data.collections.places.map((p) => (p.id === id ? new GymPlace(p.id, clean, p.equipment, p.plates, p.bar) : p)),
      });
    },
    deletePlace(id): void {
      const data = get().data;
      if (data == null) return;
      patchCollections({ places: data.collections.places.filter((p) => p.id !== id) });
      if (data.settings.activePlaceId === id) patchSettings({ activePlaceId: '' });
    },
    setPlaceBar(placeId, kg): void {
      const data = get().data;
      if (data == null) return;
      patchCollections({
        places: data.collections.places.map((p) =>
          p.id === placeId
            ? new GymPlace(p.id, p.name, p.equipment, p.plates, round3(Math.min(60, Math.max(1, kg))))
            : p,
        ),
      });
    },

    setPlatePairs(placeId, kg, pairs): void {
      const data = get().data;
      if (data == null) return;
      patchCollections({
        places: data.collections.places.map((p) => {
          if (p.id !== placeId) return p;
          const plates = new Map(p.plates);
          // Dart _plateKey: a size already in the map wins, so 2.5 typed twice
          // does not become two near-identical rows.
          let key = round3(kg);
          for (const k of plates.keys()) {
            if (Math.abs(k - kg) < 0.05) key = k;
          }
          if (pairs <= 0) plates.delete(key);
          else plates.set(key, Math.min(20, Math.max(1, Math.trunc(pairs))));
          return new GymPlace(p.id, p.name, p.equipment, plates, p.bar);
        }),
      });
    },

    clearPlates(placeId): void {
      const data = get().data;
      if (data == null) return;
      patchCollections({
        places: data.collections.places.map((p) =>
          p.id === placeId ? new GymPlace(p.id, p.name, p.equipment, new Map(), null) : p,
        ),
      });
    },

    setActivePlace(id): void {
      const data = get().data;
      if (data == null) return;
      patchSettings({ activePlaceId: data.settings.activePlaceId === id ? '' : id });
    },
    togglePlaceEquipment(id, equip): void {
      const data = get().data;
      if (data == null) return;
      patchCollections({
        places: data.collections.places.map((p) => {
          if (p.id !== id) return p;
          const gear = new Set(p.equipment);
          if (gear.has(equip)) gear.delete(equip);
          else gear.add(equip);
          return new GymPlace(p.id, p.name, gear, p.plates, p.bar);
        }),
      });
    },

    // --- tools ---
    activeToolId: null,
    openTool(id): void {
      set({ activeToolId: id });
      get().pushRoute('tool-detail');
    },
    closeTool(): void {
      set({ activeToolId: null });
      get().popRoute('tools');
    },

    deleteShot(id): void {
      const data = get().data;
      if (data == null) return;
      // Dart: a compare selection pointing at the deleted entry is cleared, so
      // comparePair falls back to the ends of the timeline instead of showing
      // an entry that no longer exists.
      if (get().compareFromId === id) set({ compareFromId: null });
      if (get().compareToId === id) set({ compareToId: null });
      patchCollections({ shots: data.collections.shots.filter((s) => s.id !== id) });
    },

    async attachShot(day, pose, srcUri): Promise<boolean> {
      const data = get().data;
      if (data == null || !(kPoses as readonly string[]).includes(pose)) return false;
      // Dart MediaStore.importFor('shot', ...): the picker's URI is copied in
      // and only the basename is kept, because Android can reclaim the cache.
      const saved = await importMedia('shot', srcUri);
      if (saved == null) return false;
      const fresh = get().data;
      if (fresh == null) return false;

      const key = new Date(day.getFullYear(), day.getMonth(), day.getDate());
      const found = fresh.collections.shots.find(
        (e) =>
          e.date.getFullYear() === key.getFullYear() &&
          e.date.getMonth() === key.getMonth() &&
          e.date.getDate() === key.getDate(),
      );
      // Dart _ensureEntry stamps the new entry with your latest bodyweight,
      // which is what the compare screen's delta is later read from.
      const weights = fresh.collections.bodyweight;
      const latest =
        weights.length === 0
          ? null
          : weights.reduce((a, b) => (a.date.getTime() >= b.date.getTime() ? a : b)).kg;
      const entry =
        found ??
        new ProgressEntry(`s${Date.now()}-${fresh.collections.shots.length}`, key, {}, latest);

      // Dart replaces the pose's old file and deletes it.
      const old = entry.shot(pose);
      if (old != null) void deleteMedia(old);
      const next = new ProgressEntry(
        entry.id,
        entry.date,
        { ...entry.shots, [pose]: saved },
        entry.weightKg,
        entry.note,
      );
      patchCollections({
        shots:
          found == null
            ? [...fresh.collections.shots, next]
            : fresh.collections.shots.map((e) => (e.id === next.id ? next : e)),
      });
      return true;
    },

    removeShot(entryId, pose): void {
      const data = get().data;
      if (data == null) return;
      const entry = data.collections.shots.find((e) => e.id === entryId);
      if (entry == null) return;
      const name = entry.shot(pose);
      if (name != null) void deleteMedia(name);
      const left = { ...entry.shots };
      delete left[pose];
      // Dart: an entry with no photos left goes entirely.
      if (Object.keys(left).length === 0) {
        get().deleteShot(entryId);
        return;
      }
      const next = new ProgressEntry(entry.id, entry.date, left, entry.weightKg, entry.note);
      patchCollections({
        shots: data.collections.shots.map((e) => (e.id === entryId ? next : e)),
      });
    },

    setPhotoInterval(days): void {
      const d = get().data;
      if (d == null) return;
      const value = days <= 0 ? 0 : Math.min(365, Math.max(1, Math.round(days)));
      patchSettings({ photoIntervalDays: value });
    },

    setBodyTimeline(on): void {
      const d = get().data;
      if (d == null) return;
      patchSettings({ bodyTimeline: on });
    },

    setAlarmSound(basename, name): void {
      const d = get().data;
      if (d == null) return;
      set({
        data: {
          ...d,
          settings: { ...d.settings, alarmSound: basename, alarmSoundName: name },
        },
      });
      schedulePersist();
    },

    momentPicks: [],

    momentsNewest(): Moment[] {
      const all = get().data?.collections.moments ?? [];
      // Dart sorts a copy by date descending.
      return [...all].sort((a, b) => b.date.getTime() - a.date.getTime());
    },

    async addMoment(srcUri, note = ''): Promise<boolean> {
      const data = get().data;
      if (data == null) return false;
      // Dart: MediaStore.importFor('moment', srcPath) — the picker's URI is
      // copied in and only the basename is stored.
      const saved = await importMedia('moment', srcUri);
      if (saved == null) return false;
      const fresh = get().data;
      if (fresh == null) return false;
      patchCollections({
        moments: [...fresh.collections.moments, new Moment(new Date(), saved, note)],
      });
      return true;
    },

    deleteMoment(file): void {
      get().deleteMoments([file]);
    },

    deleteMoments(files): void {
      const data = get().data;
      if (data == null || files.length === 0) return;
      const gone = new Set(files);
      patchCollections({
        moments: data.collections.moments.filter((m) => !gone.has(m.file)),
      });
      // Dart deletes the files too, so the store does not keep orphans.
      for (const f of gone) void deleteMedia(f);
      set({ momentPicks: get().momentPicks.filter((f) => !gone.has(f)) });
    },

    toggleMomentPick(file): void {
      const picks = get().momentPicks;
      set({
        momentPicks: picks.includes(file) ? picks.filter((f) => f !== file) : [...picks, file],
      });
    },

    clearMomentPicks(): void {
      if (get().momentPicks.length === 0) return;
      set({ momentPicks: [] });
    },

    setPlannedSets(routineId, exId, sets): void {
      const r = get().data?.collections.routines.find((x) => x.id === routineId);
      if (r == null || !r.exerciseIds.includes(exId)) return;
      if (sets.length === 0) {
        delete r.plan[exId];
      } else {
        r.plan[exId] = sets.slice(0, 20);
        const working = sets.filter((x) => x.kind !== SetKind.warmup).length;
        r.sets[exId] = Math.min(20, Math.max(1, working));
      }
      touchSession();
    },

    openStartSheet(day): void {
      set({ startSheetDay: day ?? null });
    },

    closeStartSheet(): void {
      set({ startSheetDay: undefined });
    },

    startWorkout(initialMuscles, on): void {
      set({
        trainStep: 'select',
        trainKind: null,
        selectedMuscles: [...(initialMuscles ?? [])],
        logDay: on ?? null,
      });
      get().pushRoute('train');
    },

    startFocusWorkout(): void {
      const data = get().data;
      if (data == null) return;
      get().startWorkout(suggestedFocus(data).muscles);
    },

    startPicking(on): void {
      set({
        trainStep: 'review',
        trainKind: null,
        selectedMuscles: [],
        sessionPicks: [],
        pickSeed: [],
        logDay: on ?? null,
      });
      get().pushRoute('train');
    },

    toggleMuscle(id): void {
      const cur = get().selectedMuscles;
      set({ selectedMuscles: cur.includes(id) ? cur.filter((m) => m !== id) : [...cur, id] });
    },

    trainContinue(): void {
      const data = get().data;
      const selected = get().selectedMuscles;
      if (data == null || selected.length === 0) return;
      const picks = defaultPicksForMuscles(data, selected);
      set({ trainStep: 'review', trainKind: null, sessionPicks: picks, pickSeed: [...picks] });
    },

    trainBack(): void {
      set({ trainStep: 'select', trainKind: null });
    },

    togglePick(id): void {
      const cur = get().sessionPicks;
      set({ sessionPicks: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
    },

    isPicked(id): boolean {
      return get().sessionPicks.includes(id);
    },

    clearPicks(): void {
      set({ sessionPicks: [] });
    },

    resetDefaultPicks(): void {
      const data = get().data;
      if (data == null) return;
      const kind = get().trainKind;
      const picks =
        kind == null ? defaultPicksForMuscles(data, get().selectedMuscles) : kindPicks(data, kind);
      set({ sessionPicks: picks, pickSeed: [...picks] });
    },

    toggleResetPicks(): void {
      if (get().sessionPicks.length > 0) get().clearPicks();
      else get().resetDefaultPicks();
    },

    startKindWorkout(kind): void {
      const data = get().data;
      if (data == null) return;
      const picks = kindPicks(data, kind);
      set({ trainKind: kind, trainStep: 'review', sessionPicks: picks, pickSeed: [...picks] });
    },

    setTrainStep(step): void {
      set({ trainStep: step });
    },

    setExerciseRest(exId, seconds): void {
      const d = get().data;
      if (d == null) return;
      const exerciseRest = { ...d.settings.exerciseRest };
      if (seconds == null) delete exerciseRest[exId];
      else exerciseRest[exId] = seconds <= 0 ? 0 : Math.min(600, Math.max(15, Math.trunc(seconds)));
      set({ data: { ...d, settings: { ...d.settings, exerciseRest } } });
      schedulePersist();
    },

    toggleProgress(exId): void {
      const d = get().data;
      if (d == null) return;
      const progressStep = { ...d.settings.progressStep };
      if ((progressStep[exId] ?? 0) > 0) {
        delete progressStep[exId];
      } else {
        const u = new Units(d.settings);
        progressStep[exId] = u.fromDisplayWeight(u.weightStep);
      }
      set({ data: { ...d, settings: { ...d.settings, progressStep } } });
      schedulePersist();
    },

    bumpProgressStep(exId, dir): void {
      const d = get().data;
      if (d == null) return;
      const u = new Units(d.settings);
      const step = u.weightStep;
      const current = u.toDisplayWeight(d.settings.progressStep[exId] ?? 0);
      const next = Math.min(step * 8, Math.max(step / 2, current + (dir * step) / 2));
      set({
        data: {
          ...d,
          settings: { ...d.settings, progressStep: { ...d.settings.progressStep, [exId]: u.fromDisplayWeight(next) } },
        },
      });
      schedulePersist();
    },

    setExerciseMode(exId, mode): void {
      const d = get().data;
      if (d == null) return;
      // Dart setExerciseMode: an override is only stored when it differs from
      // the exercise's own base mode, so resetting to the base clears the key.
      const mine = d.collections.custom.find((e) => e.id === exId);
      const base = mine != null ? mine.mode : (kExerciseModes[exId] ?? '');
      const wanted = mode === 'weight' ? '' : mode;
      const modeOverride = { ...d.settings.modeOverride };
      if (wanted === base) delete modeOverride[exId];
      else modeOverride[exId] = mode.length === 0 ? 'weight' : mode;
      set({ data: { ...d, settings: { ...d.settings, modeOverride } } });
      schedulePersist();
    },

    toggleRepsOnly(exId): void {
      const d = get().data;
      if (d == null) return;
      // Dart keeps both lists: an explicit "off" has to outrank the inferred
      // default, or a bodyweight exercise would snap straight back to reps-only.
      const on = isRepsOnly(d, exId);
      const repsOnly = on
        ? d.settings.repsOnly.filter((x) => x !== exId)
        : [...d.settings.repsOnly.filter((x) => x !== exId), exId];
      const repsOnlyOff = on
        ? [...d.settings.repsOnlyOff.filter((x) => x !== exId), exId]
        : d.settings.repsOnlyOff.filter((x) => x !== exId);
      set({ data: { ...d, settings: { ...d.settings, repsOnly, repsOnlyOff } } });
      schedulePersist();
    },

    toggleSuggest(exId): void {
      const d = get().data;
      if (d == null) return;
      const noSuggest = d.settings.noSuggest.includes(exId)
        ? d.settings.noSuggest.filter((x) => x !== exId)
        : [...d.settings.noSuggest, exId];
      set({ data: { ...d, settings: { ...d.settings, noSuggest } } });
      schedulePersist();
    },

    toggleAutoWarmup(exId): void {
      const d = get().data;
      if (d == null) return;
      const autoWarmup = d.settings.autoWarmup.includes(exId)
        ? d.settings.autoWarmup.filter((x) => x !== exId)
        : [...d.settings.autoWarmup, exId];
      set({ data: { ...d, settings: { ...d.settings, autoWarmup } } });
      schedulePersist();
    },

    toggleArchived(exId): void {
      const d = get().data;
      if (d == null) return;
      const archived = d.settings.archived.includes(exId)
        ? d.settings.archived.filter((x) => x !== exId)
        : [...d.settings.archived, exId];
      set({ data: { ...d, settings: { ...d.settings, archived } } });
      schedulePersist();
    },

    addCustomExercise(p): string {
      const d = get().data;
      if (d == null) return '';
      const name = p.name.trim();
      if (name === '') return '';
      // Dart: 'c<microseconds>-<seq>'; ms + a counter is close enough and stays unique.
      const id = `c${Date.now()}-${customSeq++}`;
      const ex = new Exercise(
        id,
        name,
        p.primary,
        cleanSecondary(p.primary, p.secondary ?? []),
        p.equipment,
        p.difficulty,
        '',
        cleanSteps(p.steps ?? []),
        isMode(p.mode) ? p.mode : '',
        cleanAliases(name, p.aliases ?? []),
        isKind(p.kind) ? p.kind : '',
      );
      set({ data: { ...d, collections: { ...d.collections, custom: [...d.collections.custom, ex] } } });
      schedulePersist();
      return id;
    },

    updateCustomExercise(id, p): void {
      const d = get().data;
      if (d == null) return;
      const name = p.name.trim();
      if (name === '') return;
      const custom = d.collections.custom.map((e) =>
        e.id !== id
          ? e
          : new Exercise(
              e.id,
              name,
              p.primary,
              cleanSecondary(p.primary, p.secondary ?? []),
              p.equipment,
              p.difficulty,
              e.art,
              cleanSteps(p.steps ?? []),
              isMode(p.mode) ? p.mode : '',
              cleanAliases(name, p.aliases ?? []),
              isKind(p.kind) ? p.kind : '',
            ),
      );
      set({ data: { ...d, collections: { ...d.collections, custom } } });
      schedulePersist();
    },

    mergeExerciseInto(fromId, toId): boolean {
      const d = get().data;
      if (d == null || fromId === toId) return false;
      const to = allExercises(d).find((e) => e.id === toId);
      // Dart guards: the target must exist, only your OWN exercise can be
      // merged away (built-ins keep their history), and both must be logged
      // the same way — reps-and-weight history makes no sense on a cardio row.
      const isCustom = d.collections.custom.some((e) => e.id === fromId);
      if (to == null || !isCustom || modeOf(d, fromId) !== modeOf(d, toId)) return false;

      for (const session of d.collections.sessions) {
        const i = session.exercises.findIndex((e) => e.id === fromId);
        if (i < 0) continue;
        const from = session.exercises[i]!;
        const j = session.exercises.findIndex((e) => e.id === toId);
        if (j < 0) {
          // the target is not in this session: rename the entry, keep the sets
          session.exercises[i] = new LoggedExercise(to.id, to.name, to.primary, from.sets);
        } else {
          // both present: the source's sets join the target's, then it goes
          session.exercises[j]!.sets.push(...from.sets);
          session.exercises.splice(i, 1);
        }
      }

      // Dart leaves the custom exercise itself in the library; only history moves.
      set((st) => ({ sessionRev: st.sessionRev + 1 }));
      void get().persistNow();
      return true;
    },

    deleteCustomExercise(id): void {
      const d = get().data;
      if (d == null) return;
      set({
        data: {
          ...d,
          collections: { ...d.collections, custom: d.collections.custom.filter((e) => e.id !== id) },
        },
      });
      schedulePersist();
    },

    setExerciseGoal(exId, target, due): void {
      const d = get().data;
      if (d == null || target <= 0) return;
      // Dart stores the due date at day resolution.
      const day = due == null ? null : new Date(due.getFullYear(), due.getMonth(), due.getDate());
      const exerciseGoals = { ...d.settings.exerciseGoals, [exId]: { target, due: day } };
      set({ data: { ...d, settings: { ...d.settings, exerciseGoals } } });
      void get().persistNow();
    },

    clearExerciseGoal(exId): void {
      const d = get().data;
      if (d == null || d.settings.exerciseGoals[exId] == null) return;
      const exerciseGoals = { ...d.settings.exerciseGoals };
      delete exerciseGoals[exId];
      set({ data: { ...d, settings: { ...d.settings, exerciseGoals } } });
      void get().persistNow();
    },

    setExerciseBar(exId, displayWeight): void {
      const d = get().data;
      if (d == null) return;
      const u = new Units(d.settings);
      const exerciseBar = { ...d.settings.exerciseBar };
      if (displayWeight == null) {
        delete exerciseBar[exId];
      } else {
        const clamped = Math.min(u.isLb ? 1100 : 500, Math.max(0, displayWeight));
        exerciseBar[exId] = u.fromDisplayWeight(clamped);
      }
      set({ data: { ...d, settings: { ...d.settings, exerciseBar } } });
      schedulePersist();
    },

    applyTemplate(template): number {
      const data = get().data;
      if (data == null) return 0;
      const planWasEmpty = Object.keys(data.settings.weeklyPlan).length === 0;
      const weeklyPlan = { ...data.settings.weeklyPlan };
      let made = 0;
      // Dart: identical days share one routine, keyed by name + the exact set plan.
      const sameDay = new Map<string, string>();

      for (const day of template.days) {
        const ids = new Map<string, number>();
        for (const [name, sets] of day.exercises) {
          const ex = matchExerciseByName(name);
          if (ex == null || ids.has(ex.id)) continue;
          ids.set(ex.id, sets);
        }
        if (ids.size === 0) continue;

        const key = `${day.name}|${[...ids].map(([k, v]) => `${k}:${v}`).join(',')}`;
        const twin = sameDay.get(key);
        if (twin != null) {
          if (planWasEmpty && day.weekday != null) weeklyPlan[day.weekday] = twin;
          continue;
        }

        const id = get().createRoutine(day.name);
        sameDay.set(key, id);
        const routine = get().data?.collections.routines.find((r) => r.id === id);
        if (routine != null) routine.group = template.name;
        for (const [exId, sets] of ids) {
          get().toggleRoutineExercise(id, exId);
          get().bumpRoutineSets(id, exId, sets - kDefaultRoutineSets);
        }
        if (planWasEmpty && day.weekday != null) weeklyPlan[day.weekday] = id;
        made++;
      }

      if (made === 0) return 0;
      const after = get().data;
      if (after != null) {
        set({ data: { ...after, settings: { ...after.settings, weeklyPlan } } });
      }
      touchSession();
      return made;
    },

    reorderRoutineExercise(routineId, from, to): void {
      const r = get().data?.collections.routines.find((x) => x.id === routineId);
      const ids = r?.exerciseIds;
      if (r == null || ids == null || from < 0 || from >= ids.length) return;
      // Dart: a drop below the source shifts the target up by one.
      let target = to > from ? to - 1 : to;
      target = Math.min(Math.max(target, 0), ids.length - 1);
      const [moved] = ids.splice(from, 1);
      if (moved != null) ids.splice(target, 0, moved);
      touchSession();
    },

    setRoutineColor(routineId, color): void {
      const r = get().data?.collections.routines.find((x) => x.id === routineId);
      if (r == null) return;
      r.color = color;
      touchSession();
    },

    setRoutineGroup(routineId, group): void {
      const r = get().data?.collections.routines.find((x) => x.id === routineId);
      if (r == null) return;
      r.group = group.trim();
      touchSession();
    },

    toggleChain(routineId, exId): void {
      const r = get().data?.collections.routines.find((x) => x.id === routineId);
      if (r == null) return;
      if (!r.chained.delete(exId)) r.chained.add(exId);
      touchSession();
    },

    setRoutineRest(routineId, exId, seconds): void {
      const r = get().data?.collections.routines.find((x) => x.id === routineId);
      if (r == null || !r.exerciseIds.includes(exId)) return;
      if (seconds == null) delete r.rest[exId];
      else r.rest[exId] = Math.min(600, Math.max(5, Math.trunc(seconds)));
      touchSession();
    },

    exportCsvText(): string {
      return exportCsv(get().data?.collections.sessions ?? []);
    },

    importParsedSessions(parsed): number {
      // Dart _sessionKey / _normName: two imports of the same file must not
      // double up, so a workout is identified by its timestamp and the shape
      // of its exercises.
      const sessionKey = (x: LoggedSession): string =>
        `${x.date.toISOString()}|${x.exercises.map((e) => `${e.id}:${e.sets.length}`).join(',')}`;
      const normName = (x: string): string =>
        x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const data = get().data;
      if (data == null) return 0;
      const sessions = data.collections.sessions;
      const seen = new Set(sessions.map(sessionKey));
      let added = 0;
      for (const ps of parsed) {
        const exs: LoggedExercise[] = [];
        for (const pe of ps.exercises) {
          if (pe.sets.length === 0) continue;
          const match =
            (pe.id == null ? null : kExerciseById.get(pe.id) ?? null) ??
            matchExerciseByName(pe.name);
          const id = match?.id ?? `imp:${normName(pe.name).replace(/ /g, '-')}`;
          const hint = (pe.muscle ?? '').toLowerCase();
          const primary =
            match?.primary ??
            (kFilterMuscles.includes(hint) ? hint : guessMuscle(pe.name) ?? 'other');
          exs.push(
            new LoggedExercise(
              id,
              match?.name ?? pe.name,
              primary,
              pe.sets.map((x) => new LoggedSet(x.reps, x.weightKg, SetKind.normal, x.rpe)),
            ),
          );
        }
        if (exs.length === 0) continue;
        const ls = new LoggedSession(ps.date, ps.durationSec, exs);
        const key = sessionKey(ls);
        if (seen.has(key)) continue;
        sessions.push(ls);
        seen.add(key);
        added++;
      }
      if (added > 0) {
        sessions.sort((a, b) => a.date.getTime() - b.date.getTime());
        set({ sessionRev: get().sessionRev + 1 });
        schedulePersist();
      }
      return added;
    },

    importParsedWeights(parsed): number {
      const data = get().data;
      if (data == null) return 0;
      const list = data.collections.bodyweight;
      const seen = new Set(list.map((e) => dayKey(e.date).getTime()));
      let added = 0;
      for (const w of parsed) {
        if (w.kg <= 0) continue;
        const k = dayKey(w.date).getTime();
        if (seen.has(k)) continue;
        seen.add(k);
        list.push(new BodyweightEntry(w.date, round3(w.kg)));
        added++;
      }
      if (added > 0) {
        list.sort((a, b) => a.date.getTime() - b.date.getTime());
        // Dart follows the import with the newest weigh-in and reseeds its
        // calculators from the profile; here the calculators read the
        // profile directly, so setting the weight is the whole of it.
        const latest = list[list.length - 1];
        if (latest != null) data.collections.profile.weightKg = latest.kg;
        set({ sessionRev: get().sessionRev + 1 });
        schedulePersist();
      }
      return added;
    },

    resetAllData(): void {
      set({ data: loadGymData({}), rawDoc: {}, route: 'home', routeStack: [], sessionRev: get().sessionRev + 1 });
      schedulePersist();
    },

    async exportBackup(): Promise<Uint8Array | null> {
      const { data, rawDoc } = get();
      if (data == null) return null;
      // Dart carries the photos in the archive; without them a restore keeps
      // the references and loses the images.
      const wanted = backupMediaPaths({
        shots: [...data.collections.shots].sort((a, b) => a.date.getTime() - b.date.getTime()),
        moments: data.collections.moments,
        poses: kPoses,
      });
      const media: BackupMedia[] = [];
      for (const [basename, path] of wanted) {
        const bytes = await readMediaBytes(basename);
        // Dart skips a file it cannot read rather than failing the export.
        if (bytes != null && bytes.length > 0) media.push({ name: path, bytes });
      }
      return buildBackupBytes(finite(saveGymData(rawDoc, data)), media);
    },
    async importBackup(bytes): Promise<boolean> {
      const doc = readBackupDoc(bytes);
      if (doc == null) return false;
      const next = loadGymData(doc);
      set({ rawDoc: doc, data: next });
      // Put the photos back under the basenames the document references.
      const wanted = backupMediaPaths({
        shots: [...next.collections.shots].sort((a, b) => a.date.getTime() - b.date.getTime()),
        moments: next.collections.moments,
        poses: kPoses,
      });
      for (const [basename, data] of readBackupMedia(bytes, wanted)) {
        await writeMediaBytes(basename, data);
      }
      await get().persistNow();
      return true;
    },

    exSearch: '',
    exMuscle: null,
    exEquipment: null,
    exDifficulty: null,
    exKind: null,
    exFavouritesOnly: false,
    exArchivedOnly: false,
    exNoGearOnly: false,
    exMineOnly: false,
    setExSearch(value): void {
      set({ exSearch: value });
    },
    setMuscleFilter(id): void {
      set((s) => ({ exMuscle: s.exMuscle === id ? null : id }));
    },
    setEquipmentFilter(equipment): void {
      set({ exNoGearOnly: false });
      set((s) => ({ exEquipment: s.exEquipment === equipment ? null : equipment }));
    },
    setDifficultyFilter(difficulty): void {
      set((s) => ({ exDifficulty: s.exDifficulty === difficulty ? null : difficulty }));
    },
    setKindFilter(kind): void {
      set((st) => ({ exKind: st.exKind === kind ? null : kind }));
    },
    toggleFavouritesFilter(): void {
      set((st) => ({ exFavouritesOnly: !st.exFavouritesOnly }));
    },
    toggleArchivedFilter(): void {
      set((st) => ({ exArchivedOnly: !st.exArchivedOnly }));
    },
    toggleNoGearFilter(): void {
      // Dart: picking "no gear" clears any equipment filter, and vice versa.
      set((st) => ({ exNoGearOnly: !st.exNoGearOnly, exEquipment: st.exNoGearOnly ? st.exEquipment : null }));
    },
    toggleMineFilter(): void {
      set((st) => ({ exMineOnly: !st.exMineOnly }));
    },
    clearExFilters(): void {
      set({
        exSearch: '',
        exMuscle: null,
        exEquipment: null,
        exDifficulty: null,
        exKind: null,
        exFavouritesOnly: false,
        exArchivedOnly: false,
        exNoGearOnly: false,
        exMineOnly: false,
      });
    },
  };
});
