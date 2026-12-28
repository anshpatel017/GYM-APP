/**
 * The "Routine with AI" request text, ported from lib/state/fit_state.dart
 * (planTemplate / planWeeksTemplate / planRequestText / planSummaryText).
 *
 * Nothing here talks to a network: these build the text you copy out into
 * whatever assistant you already use, and `parsePlan` reads the reply back.
 */
import { allExercises, fitsHere, isArchived, modeOf } from '../catalog/library';
import { localizedExerciseName } from '../catalog/catalogI18n';
import type { GymData } from '../persistence/gymData';
import type { Routine } from '../models';
import { SetKind } from '../models/workout';
import { chainsToNext, planIdsOn, routineSets, routineTitle } from '../state/routineLogic';
import { personalRecords } from '../stats/stats';
import { recordLabel } from '../utils/format';
import { Measures } from '../utils/measures';
import { Units } from '../utils/units';

type T = (key: string, args?: Record<string, string | number>) => string;

/**
 * Dart FitState.planTemplate: the shape the importer reads back, shown to the
 * assistant as an example. Kept exactly so a reply built from it parses.
 */
export const PLAN_TEMPLATE = [
  '{',
  '  "program": "Upper Lower",',
  '  "unit": "kg",',
  '  "routines": [',
  '    {',
  '      "name": "Upper A",',
  '      "days": ["Monday", "Thursday"],',
  '      "exercises": [',
  '        {"name": "Barbell Bench Press", "sets": 4, "reps": 8, "weight": 60, "rest": 120,',
  '         "plan": [{"type": "warmup", "reps": 10, "weight": 30}]},',
  '        {"name": "Barbell Bent Over Row", "sets": 4, "reps": 8, "superset": true},',
  '        {"name": "Dumbbell Biceps Curl", "sets": 3, "reps": 12}',
  '      ]',
  '    }',
  '  ]',
  '}',
].join('\n');

/** Dart FitState.planWeeksTemplate: the same thing across several weeks. */
export const PLAN_WEEKS_TEMPLATE = [
  '{"program": "12 weeks", "weeks": [',
  '  {"name": "Week 1", "routines": [{"name": "Day A", "exercises": [{"name": "Barbell Full Squat", "sets": 3, "reps": 8}]}]},',
  '  {"name": "Week 2", "routines": [{"name": "Day A", "exercises": [{"name": "Barbell Full Squat", "sets": 4, "reps": 8}]}]}',
  ']}',
].join('\n');

/**
 * Dart planRequestText: the whole request you paste into an assistant. It
 * carries who you are, how often you train, your recent best sets, the
 * format to answer in, and - the point of the thing - every exercise your
 * library can actually do at the place you are training, so the reply names
 * exercises that exist.
 */
export function planRequestText(data: GymData, t: T, locale: string, now: Date = new Date()): string {
  const units = new Units(data.settings);
  const measures = new Measures(data.settings);
  const profile = data.collections.profile;
  const sessions = data.collections.sessions;

  const here = allExercises(data).filter((e) => fitsHere(data, e) && !isArchived(data, e.id));
  const month = now.getTime() - 30 * 86400000;
  const recent = sessions.filter((s) => s.date.getTime() > month).length;
  const records = personalRecords(sessions).slice(0, 5);
  const place = data.collections.places.find((pl) => pl.id === data.settings.activePlaceId) ?? null;
  // Dart weeklyTarget: an unset goal counts as four days.
  const target = profile.weeklyGoal <= 0 ? 4 : profile.weeklyGoal;

  const lines: string[] = [
    `GymMane · ${place?.name ?? t('placeAll')}`,
    t('planAboutMe'),
    `- ${t('planBody', {
      sex: profile.sex === 'female' ? t('female') : t('male'),
      age: profile.age,
      height: measures.heightLabel(profile.heightCm),
      weight: units.weightLabel(profile.weightKg),
    })}`,
    `- ${t('planDays', { n: target })}`,
    sessions.length === 0 ? `- ${t('planNoHistory')}` : `- ${t('planHistory', { n: recent })}`,
  ];
  if (records.length > 0) {
    lines.push(`- ${t('planBestLifts')}: ${records.map((r) => `${r.name} ${recordLabel(r, units)}`).join('; ')}`);
  }
  lines.push(
    t('planAskFirst'),
    '',
    t('planIntro'),
    t('planFormat'),
    PLAN_TEMPLATE,
    t('planFormatNotes'),
    PLAN_WEEKS_TEMPLATE,
    '',
  );

  for (const ex of here) {
    const local = localizedExerciseName(ex.id, locale, ex.name);
    const label = local === ex.name ? ex.name : `${ex.name} (${local})`;
    const mode = modeOf(data, ex.id);
    lines.push(`${label} | ${ex.primary} | ${ex.equipment} | ${ex.difficulty}${mode === '' ? '' : ` | ${mode}`}`);
  }
  return lines.join('\n');
}

/**
 * Dart planSummaryText: routines as plain text to share - the name with the
 * days it runs on, then a line per exercise with its sets, reps, weight and
 * whether it chains into the next one.
 */
export function planSummaryText(data: GymData, list: readonly Routine[], t: T, locale: string): string {
  const units = new Units(data.settings);
  const byId = new Map(allExercises(data).map((e) => [e.id, e]));
  const out: string[] = [];

  for (const r of list) {
    const days: string[] = [];
    for (let d = 1; d <= 7; d++) {
      if (planIdsOn(data, d).includes(r.id)) days.push(t('weekdayShort', { n: d }));
    }
    const title = routineTitle(r, t('newRoutineName'));
    out.push(days.length === 0 ? title : `${title} · ${days.join(', ')}`);

    for (const id of r.exerciseIds) {
      const ex = byId.get(id);
      if (ex == null) continue;
      // Dart reads the first working set for the reps and weight, and
      // routineSets for the count (which falls back to the default).
      const first = (r.plan[id] ?? []).filter((pl) => pl.kind !== SetKind.warmup)[0];
      let detail = `${routineSets(r, id)}`;
      if (first?.reps != null) detail += ` × ${first.reps}`;
      if (first?.weightKg != null) detail += ` @ ${units.weightLabel(first.weightKg)}`;
      const chains = chainsToNext(r, id);
      out.push(`• ${localizedExerciseName(ex.id, locale, ex.name)} — ${detail}${chains ? ' +' : ''}`);
    }
    out.push('');
  }
  return out.join('\n').trim();
}
