/**
 * The scalar preference keys and override maps/sets of the persisted blob,
 * ported from loadFromStore / _loadToggles / toJson in lib/state/fit_state.dart
 * and the defaults/clamps in lib/state/settings_state.dart. Together with
 * collections.ts this gives a fully typed round-trip of the `gymmane_v1` document
 * (moments are left as passthrough — that model is not ported yet).
 */
import type { Json, JsonValue } from '../models';
import { parseDate, toDartIso } from '../utils/dates';

export const WEEK_STARTS = [1, 6, 7]; // Mon, Sat, Sun
// Allowed weight steps (same values as utils/units, kept local to avoid a barrel clash).
const KG_STEPS = [0.5, 1.0, 1.25, 2.0, 2.5, 5.0];
const LB_STEPS = [1.0, 2.5, 5.0, 10.0];

export interface ExerciseGoal {
  target: number;
  due: Date | null;
}

export interface GymSettings {
  themePref: string;
  units: string;
  language: string;
  restSeconds: number;
  alarmSound: string | null;
  alarmSoundName: string | null;
  bgPattern: string;
  heatTone: string;
  bgDim: number;
  showFocus: boolean;
  showRecommended: boolean;
  showWeekStats: boolean;
  showRoutineRow: boolean;
  levelHints: boolean;
  toastSound: boolean;
  heatmapLabels: boolean;
  weekStartDay: number;
  autoAdvance: boolean;
  keepScreenOn: boolean;
  startCountdown: boolean;
  gamification: boolean;
  logRpe: boolean;
  effortScale: 'rpe' | 'rir';
  stepKg: number;
  stepLb: number;
  demoSize: string;
  demoLoop: string;
  alarmStyle: string;
  trainReminderMin: number | null;
  smartReminder: boolean;
  alarmAskedAt: number | null;
  onboarded: boolean;
  multiPlan: boolean;
  photoIntervalDays: number;
  bodyTimeline: boolean;
  activePlaceId: string;
  favorites: Record<string, boolean>;
  checkins: string[];
  weeklyPlan: Record<number, string>;
  planExtras: Record<number, string[]>;
  noSuggest: string[];
  archived: string[];
  levelStay: string[];
  autoWarmup: string[];
  repsOnly: string[];
  repsOnlyOff: string[];
  levelSeen: Record<string, number>;
  levelShown: Record<string, number[]>;
  exerciseGoals: Record<string, ExerciseGoal>;
  exerciseBar: Record<string, number>;
  videoMarks: Record<string, Record<number, number>>;
  modeOverride: Record<string, string>;
  secondaryOverride: Record<string, string[]>;
  exerciseRest: Record<string, number>;
  progressStep: Record<string, number>;
  exerciseMedia: Record<string, string>;
  awards: Record<string, Date>;
  awardsSeen: string[];
}

const THEMES = ['system', 'dark', 'amoled', 'light'];
const MODES = ['weight', 'cardio', 'time'];

const asInt = (v: JsonValue | undefined): number | undefined =>
  typeof v === 'number' ? Math.trunc(v) : undefined;
const asNum = (v: JsonValue | undefined): number | undefined => (typeof v === 'number' ? v : undefined);
const asBool = (v: JsonValue | undefined, dflt: boolean): boolean => (typeof v === 'boolean' ? v : dflt);
const asStr = (v: JsonValue | undefined, dflt: string): string => (typeof v === 'string' ? v : dflt);
const asObj = (v: JsonValue | undefined): Json => (v != null && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});
const asArr = (v: JsonValue | undefined): JsonValue[] => (Array.isArray(v) ? v : []);
const strList = (v: JsonValue | undefined): string[] => asArr(v).filter((x): x is string => typeof x === 'string');

function themeFrom(doc: Json): string {
  const pref = doc['theme'];
  if (typeof pref === 'string' && THEMES.includes(pref)) return pref;
  const dark = doc['dark'];
  if (typeof dark === 'boolean') return dark ? 'dark' : 'light';
  return 'dark';
}
function stepFrom(raw: JsonValue | undefined, allowed: number[], fallback: number): number {
  const v = asNum(raw);
  return v != null && allowed.includes(v) ? v : fallback;
}
/** Dart's computed `dark` getter; `systemDark` stands in for platform brightness. */
export function isDark(themePref: string, systemDark = false): boolean {
  return themePref === 'system' ? systemDark : themePref !== 'light';
}

export function loadSettings(doc: Json): GymSettings {
  const weekStart = doc['weekStart'];
  const weeklyPlan: Record<number, string> = {};
  for (const [k, v] of Object.entries(asObj(doc['weeklyPlan']))) {
    if (typeof v === 'string') weeklyPlan[Number.parseInt(k, 10)] = v;
  }
  const planExtras: Record<number, string[]> = {};
  for (const [k, v] of Object.entries(asObj(doc['planExtras']))) {
    const day = Number.parseInt(k, 10);
    const list = asArr(v).filter((x): x is string => typeof x === 'string' && x !== weeklyPlan[day]);
    if (list.length > 0) planExtras[day] = list;
  }
  const favorites: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(asObj(doc['favorites']))) favorites[k] = v === true;

  const levelSeen: Record<string, number> = {};
  for (const [k, v] of Object.entries(asObj(doc['levelSeen']))) levelSeen[k] = Math.trunc(v as number);
  const levelShown: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(asObj(doc['levelShown']))) {
    levelShown[k] = asArr(v).map((x) => Math.trunc(x as number));
  }
  const exerciseGoals: Record<string, ExerciseGoal> = {};
  for (const [k, v] of Object.entries(asObj(doc['goals']))) {
    const g = asObj(v);
    const dueMs = asInt(g['d']);
    exerciseGoals[k] = { target: g['t'] as number, due: dueMs == null ? null : new Date(dueMs) };
  }
  const exerciseBar: Record<string, number> = {};
  for (const [k, v] of Object.entries(asObj(doc['barKg']))) exerciseBar[k] = v as number;
  const videoMarks: Record<string, Record<number, number>> = {};
  for (const [k, v] of Object.entries(asObj(doc['marks']))) {
    const inner: Record<number, number> = {};
    for (const [i, ms] of Object.entries(asObj(v))) inner[Number.parseInt(i, 10)] = Math.trunc(ms as number);
    videoMarks[k] = inner;
  }
  const modeOverride: Record<string, string> = {};
  for (const [k, v] of Object.entries(asObj(doc['exMode']))) if (typeof v === 'string' && MODES.includes(v)) modeOverride[k] = v;
  const secondaryOverride: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(asObj(doc['exSecondary']))) secondaryOverride[k] = strList(v);
  const exerciseRest: Record<string, number> = {};
  for (const [k, v] of Object.entries(asObj(doc['exRest']))) {
    const n = asInt(v);
    if (n != null) exerciseRest[k] = n <= 0 ? 0 : Math.min(Math.max(n, 15), 600);
  }
  const progressStep: Record<string, number> = {};
  for (const [k, v] of Object.entries(asObj(doc['progress']))) progressStep[k] = v as number;
  const exerciseMedia: Record<string, string> = {};
  for (const [k, v] of Object.entries(asObj(doc['media']))) if (typeof v === 'string' && v.length > 0) exerciseMedia[k] = v;
  const awards: Record<string, Date> = {};
  for (const [k, v] of Object.entries(asObj(doc['awards']))) awards[k] = parseDate(typeof v === 'string' ? v : '') ?? new Date();

  return {
    themePref: themeFrom(doc),
    units: asStr(doc['units'], 'kg'),
    language: asStr(doc['language'], 'en'),
    restSeconds: asInt(doc['rest']) ?? 90,
    alarmSound: typeof doc['alarmSound'] === 'string' ? doc['alarmSound'] : null,
    alarmSoundName: typeof doc['alarmSoundName'] === 'string' ? doc['alarmSoundName'] : null,
    bgPattern: asStr(doc['bg'], 'dots'),
    heatTone: asStr(doc['heatTone'], 'ember'),
    bgDim: asNum(doc['bgDim']) ?? 0.55,
    showFocus: asBool(doc['showFocus'], true),
    showRecommended: asBool(doc['showRecs'], true),
    showWeekStats: asBool(doc['showWeek'], true),
    showRoutineRow: asBool(doc['showRoutineRow'], true),
    levelHints: asBool(doc['levelHints'], true),
    toastSound: asBool(doc['toastSound'], true),
    heatmapLabels: asBool(doc['heatLabels'], true),
    weekStartDay: typeof weekStart === 'number' && WEEK_STARTS.includes(weekStart) ? weekStart : 1,
    autoAdvance: asBool(doc['autoAdvance'], true),
    keepScreenOn: asBool(doc['keepAwake'], true),
    startCountdown: asBool(doc['countdown'], true),
    gamification: asBool(doc['gamify'], true),
    logRpe: asBool(doc['rpe'], false),
    effortScale: doc['effort'] === 'rir' ? 'rir' : 'rpe',
    stepKg: stepFrom(doc['stepKg'], KG_STEPS, 2.5),
    stepLb: stepFrom(doc['stepLb'], LB_STEPS, 5),
    demoSize: asStr(doc['demo'], 'large'),
    demoLoop: asStr(doc['demoLoop'], 'always'),
    alarmStyle: asStr(doc['alarmStyle'], 'quiet'),
    trainReminderMin: asInt(doc['trainAt']) ?? null,
    smartReminder: asBool(doc['trainSmart'], false),
    alarmAskedAt: asInt(doc['alarmAskedAt']) ?? null,
    onboarded: asBool(doc['onboarded'], false),
    multiPlan: asBool(doc['multiPlan'], false),
    photoIntervalDays: asInt(doc['photoEvery']) ?? 30,
    bodyTimeline: asBool(doc['bodyTl'], false),
    activePlaceId: asStr(doc['place'], ''),
    favorites,
    checkins: strList(doc['checkins']),
    weeklyPlan,
    planExtras,
    noSuggest: strList(doc['noSuggest']),
    archived: strList(doc['archived']),
    levelStay: strList(doc['levelStay']),
    autoWarmup: strList(doc['warmup']),
    repsOnly: strList(doc['repsOnly']),
    repsOnlyOff: strList(doc['repsOnlyOff']),
    levelSeen,
    levelShown,
    exerciseGoals,
    exerciseBar,
    videoMarks,
    modeOverride,
    secondaryOverride,
    exerciseRest,
    progressStep,
    exerciseMedia,
    awards,
    awardsSeen: strList(doc['awardsSeen']),
  };
}

/** Writes the settings keys onto `doc` (preserving any other keys), matching toJson. */
export function saveSettings(doc: Json, s: GymSettings, systemDark = false): Json {
  const goals: Json = {};
  for (const [k, g] of Object.entries(s.exerciseGoals)) {
    goals[k] = g.due == null ? { t: g.target } : { t: g.target, d: g.due.getTime() };
  }
  const marks: Json = {};
  for (const [k, inner] of Object.entries(s.videoMarks)) {
    const m: Json = {};
    for (const [i, ms] of Object.entries(inner)) m[i] = ms;
    marks[k] = m;
  }
  const weeklyPlan: Json = {};
  for (const [k, v] of Object.entries(s.weeklyPlan)) weeklyPlan[k] = v;
  const planExtras: Json = {};
  for (const [k, v] of Object.entries(s.planExtras)) planExtras[k] = v;
  const awards: Json = {};
  for (const [k, date] of Object.entries(s.awards)) awards[k] = toDartIso(date);

  return {
    ...doc,
    dark: isDark(s.themePref, systemDark),
    theme: s.themePref,
    units: s.units,
    language: s.language,
    rest: s.restSeconds,
    alarmSound: s.alarmSound,
    alarmSoundName: s.alarmSoundName,
    bg: s.bgPattern,
    heatTone: s.heatTone,
    bgDim: s.bgDim,
    showFocus: s.showFocus,
    showRecs: s.showRecommended,
    showWeek: s.showWeekStats,
    showRoutineRow: s.showRoutineRow,
    levelHints: s.levelHints,
    toastSound: s.toastSound,
    heatLabels: s.heatmapLabels,
    weekStart: s.weekStartDay,
    autoAdvance: s.autoAdvance,
    keepAwake: s.keepScreenOn,
    countdown: s.startCountdown,
    gamify: s.gamification,
    rpe: s.logRpe,
    effort: s.effortScale,
    stepKg: s.stepKg,
    stepLb: s.stepLb,
    demo: s.demoSize,
    demoLoop: s.demoLoop,
    alarmStyle: s.alarmStyle,
    noSuggest: [...s.noSuggest],
    archived: [...s.archived],
    levelStay: [...s.levelStay],
    levelSeen: { ...s.levelSeen },
    levelShown: Object.fromEntries(Object.entries(s.levelShown).map(([k, v]) => [k, [...v]])),
    goals,
    barKg: { ...s.exerciseBar },
    marks,
    exMode: { ...s.modeOverride },
    exSecondary: Object.fromEntries(Object.entries(s.secondaryOverride).map(([k, v]) => [k, [...v]])),
    trainAt: s.trainReminderMin,
    trainSmart: s.smartReminder,
    alarmAskedAt: s.alarmAskedAt,
    onboarded: s.onboarded,
    favorites: { ...s.favorites },
    place: s.activePlaceId,
    checkins: [...s.checkins],
    weeklyPlan,
    planExtras,
    multiPlan: s.multiPlan,
    media: { ...s.exerciseMedia },
    exRest: { ...s.exerciseRest },
    progress: { ...s.progressStep },
    warmup: [...s.autoWarmup],
    repsOnly: [...s.repsOnly],
    repsOnlyOff: [...s.repsOnlyOff],
    awards,
    awardsSeen: [...s.awardsSeen],
    photoEvery: s.photoIntervalDays,
    bodyTl: s.bodyTimeline,
  };
}
