import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { Segmented } from '../../components/kit';
import { useT, type TFunction } from '../../i18n/useT';
import { Units } from '../../utils/units';
import { fmt } from '../../utils/num';
import { kToolMeta, toolLabelKey } from '../../catalog/exercises';
import {
  activityLabel,
  bmi,
  bmiCategory,
  bmr,
  bodyFatNavy,
  defaultPlateSteps,
  dotsScore,
  estimate1RM,
  ffmiLevel,
  ffmiScore,
  macros,
  platesPerSide,
  rpeOneRm,
  rpeTargetLoad,
  strengthLevel,
  tdee,
  warmupSets,
  wilksScore,
} from '../../utils/calculators';
import { Ic, SvgPathIcon } from '../../icons/Ic';
import { kDotsLifts } from '../../catalog/exercises';
import { bestLift } from '../../stats/stats';
import { t } from '../../i18n/i18n';
import { sentenceCase } from '../../utils/format';
import { round1 } from '../../utils/num';

type Kind = 'wt' | 'len' | 'int' | 'pct' | 'rpe' | 'activity';
interface Input {
  key: string;
  /** ARB key; resolved at render so it follows the active language. */
  label: string;
  kind: Kind;
  metricDefault: number;
  femaleOnly?: boolean;
  /** Dart _sectionLabel: an ARB key drawn as a heading above this row. */
  section?: string;
  /** Seeds this row from the profile, as Dart's _seedFromProfile does. */
  fromProfile?: 'weightKg' | 'heightCm' | 'activity' | 'age';
  /** Seeds this row from your best estimated 1RM on that exercise. */
  fromBest?: string;
}
interface ResultRow {
  label: string;
  value: string;
  big?: boolean;
  /** Dart's result hint — the line under the big value (already localized). */
  hint?: string;
}
interface ToolDef {
  needsSex?: boolean;
  inputs: Input[];
  /** Dart _note: the explanatory line under the inputs (an ARB key). */
  note?: string;
  /** Dart dotsTotalLine: a running total of the lift rows, in display units. */
  totalOf?: string[];
  compute: (v: Record<string, number>, u: Units, sex: string) => ResultRow[];
}

const CM_PER_IN = 2.54;

/** height → cm (lb users type inches); weight helpers come from Units. */
const toCm = (u: Units, shown: number): number => (u.isLb ? shown * CM_PER_IN : shown);

/**
 * Dart's DOTS/Wilks rows: your bodyweight, then "your best lifts" — squat,
 * bench and deadlift, each seeded from your own best estimated 1RM.
 */
const LIFT_INPUTS: Input[] = [
  { key: 'body', label: 'bodyweight', kind: 'wt', metricDefault: 80, fromProfile: 'weightKg' },
  { key: 'squat', label: 'dotsSquat', kind: 'wt', metricDefault: 140, section: 'dotsBestLifts', fromBest: kDotsLifts[0] },
  { key: 'bench', label: 'dotsBench', kind: 'wt', metricDefault: 100, fromBest: kDotsLifts[1] },
  { key: 'deadlift', label: 'dotsDeadlift', kind: 'wt', metricDefault: 180, fromBest: kDotsLifts[2] },
];

/** Dart dotsTotal: the three lifts added up, back in kg. */
function liftTotalKg(v: Record<string, number>, u: Units): number {
  return u.fromDisplayWeight((v.squat ?? 0) + (v.bench ?? 0) + (v.deadlift ?? 0));
}

const TOOLS: Record<string, ToolDef> = {
  rm: {
    inputs: [
      { key: 'weight', label: 'weightLifted', kind: 'wt', metricDefault: 60 },
      { key: 'reps', label: 'repsPerformed', kind: 'int', metricDefault: 5 },
    ],
    compute: (v, u) => {
      const one = estimate1RM(v.weight!, Math.round(v.reps!));
      return [
        { label: 'Estimated 1RM', value: `${fmt(one)} ${u.units}`, big: true },
        { label: '95% · ~2 reps', value: `${fmt(one * 0.95)} ${u.units}` },
        { label: '90% · ~4 reps', value: `${fmt(one * 0.9)} ${u.units}` },
        { label: '85% · ~6 reps', value: `${fmt(one * 0.85)} ${u.units}` },
      ];
    },
  },
  bmi: {
    inputs: [
      { key: 'weight', label: 'weightLabel', kind: 'wt', metricDefault: 75, fromProfile: 'weightKg' },
      { key: 'height', label: 'heightLabel', kind: 'len', metricDefault: 175, fromProfile: 'heightCm' },
    ],
    compute: (v, u) => {
      const value = bmi(u.fromDisplayWeight(v.weight!), toCm(u, v.height!));
      return [
        { label: 'BMI', value: fmt(value), big: true },
        { label: 'Category', value: bmiCategory(value) },
      ];
    },
  },
  cal: {
    needsSex: true,
    inputs: [
      { key: 'weight', label: 'weightLabel', kind: 'wt', metricDefault: 75, fromProfile: 'weightKg' },
      { key: 'height', label: 'heightLabel', kind: 'len', metricDefault: 175, fromProfile: 'heightCm' },
      { key: 'age', label: 'ageLabel', kind: 'int', metricDefault: 28, fromProfile: 'age' },
      { key: 'activity', label: 'activityLabel', kind: 'activity', metricDefault: 1.55, fromProfile: 'activity' },
    ],
    compute: (v, u, sex) => {
      const b = bmr(sex, u.fromDisplayWeight(v.weight!), toCm(u, v.height!), Math.round(v.age!));
      const t = tdee(b, v.activity!);
      const m = macros(t);
      return [
        { label: 'Maintenance (TDEE)', value: `${Math.round(t)} kcal`, big: true },
        { label: 'BMR', value: `${Math.round(b)} kcal` },
        { label: 'Protein / Carbs / Fat', value: `${m.protein} / ${m.carbs} / ${m.fat} g` },
      ];
    },
  },
  bf: {
    needsSex: true,
    inputs: [
      { key: 'height', label: 'heightLabel', kind: 'len', metricDefault: 175, fromProfile: 'heightCm' },
      { key: 'neck', label: 'neck', kind: 'len', metricDefault: 38 },
      { key: 'waist', label: 'waist', kind: 'len', metricDefault: 84 },
      { key: 'hip', label: 'hip', kind: 'len', metricDefault: 98, femaleOnly: true },
    ],
    compute: (v, u, sex) => {
      const bfv = bodyFatNavy(sex, toCm(u, v.height!), toCm(u, v.neck!), toCm(u, v.waist!), toCm(u, v.hip ?? 0));
      return [{ label: 'Body fat (US Navy)', value: `${fmt(bfv)} %`, big: true }];
    },
  },
  ffmi: {
    needsSex: true,
    inputs: [
      { key: 'weight', label: 'weightLabel', kind: 'wt', metricDefault: 75, fromProfile: 'weightKg' },
      { key: 'height', label: 'heightLabel', kind: 'len', metricDefault: 175, fromProfile: 'heightCm' },
      { key: 'bodyfat', label: 'ffmiBodyFat', kind: 'pct', metricDefault: 15 },
    ],
    compute: (v, u, sex) => {
      const score = ffmiScore(u.fromDisplayWeight(v.weight!), toCm(u, v.height!), v.bodyfat!);
      return [{ label: 'FFMI', value: fmt(score), big: true, hint: t(`ffmiLevel${ffmiLevel(score, sex)}`) }];
    },
  },
  plate: {
    inputs: [
      { key: 'target', label: 'targetWeight', kind: 'wt', metricDefault: 100 },
      { key: 'bar', label: 'barWeight', kind: 'wt', metricDefault: 20 },
    ],
    compute: (v, u) => {
      const steps = defaultPlateSteps(u.isLb);
      const parts = platesPerSide(v.target!, v.bar!, steps);
      if (parts.length === 0) return [{ label: 'Per side', value: 'Just the bar', big: true }];
      return [
        { label: 'Per side', value: parts.map((p) => `${p.count}×${fmt(p.weight)}`).join('  '), big: true },
        ...parts.map((p) => ({ label: `${fmt(p.weight)} ${u.units} plates`, value: `${p.count} per side` })),
      ];
    },
  },
  warmup: {
    inputs: [{ key: 'target', label: 'workingWeight', kind: 'wt', metricDefault: 100 }],
    compute: (v, u) => {
      const sets = warmupSets(v.target!, u.plateStep);
      return sets.map((s, i) => ({ label: `Set ${i + 1} · ${s.pct} × ${s.reps}`, value: `${fmt(s.weight)} ${u.units}` }));
    },
  },
  // Dart tool_detail_screen 'rpe': two sections - the set you just did, then
  // what you want to do - and the answer is the weight for that goal, not the
  // 1RM. RN had only the first half, so the tool never answered its question.
  rpe: {
    inputs: [
      { key: 'weight', label: 'weightLifted', kind: 'wt', metricDefault: 80, section: 'rpeYourSet' },
      { key: 'reps', label: 'repsPerformed', kind: 'int', metricDefault: 5 },
      { key: 'rpe', label: 'rpeEffortLabel', kind: 'rpe', metricDefault: 8 },
      { key: 'goalReps', label: 'repsCol', kind: 'int', metricDefault: 5, section: 'rpeGoal' },
      { key: 'goalRpe', label: 'rpeEffortLabel', kind: 'rpe', metricDefault: 8 },
    ],
    note: 'rpeExplain',
    compute: (v, u) => {
      const one = rpeOneRm(v.weight!, Math.round(v.reps!), v.rpe!);
      // Dart rpeResult rounds in display units: 5 lb or 2.5 kg.
      const load = rpeTargetLoad(one, Math.round(v.goalReps!), v.goalRpe!, u.isLb ? 5 : 2.5);
      return [
        {
          label: t('toolNameRpe'),
          value: `${fmt(load)} ${u.units}`,
          big: true,
          hint: t('rpeResultHint', { reps: Math.round(v.goalReps!), rpe: fmt(v.goalRpe!) }),
        },
        { label: t('rpeOneRmLine', { value: `${fmt(one)} ${u.units}` }), value: '' },
      ];
    },
  },
  dots: {
    needsSex: true,
    inputs: LIFT_INPUTS,
    totalOf: ['squat', 'bench', 'deadlift'],
    note: 'dotsExplain',
    compute: (v, u, sex) => {
      const score = dotsScore(sex, liftTotalKg(v, u), u.fromDisplayWeight(v.body!));
      return [{ label: 'DOTS', value: fmt(score), big: true, hint: t(`dotsLevel${strengthLevel(score)}`) }];
    },
  },
  wilks: {
    needsSex: true,
    inputs: LIFT_INPUTS,
    totalOf: ['squat', 'bench', 'deadlift'],
    note: 'wilksExplain',
    compute: (v, u, sex) => {
      const score = wilksScore(sex, liftTotalKg(v, u), u.fromDisplayWeight(v.body!));
      return [{ label: 'Wilks', value: fmt(score), big: true, hint: t(`dotsLevel${strengthLevel(score)}`) }];
    },
  },
};

const ACTIVITY_OPTS = [
  { key: '1.2', label: 'Sedentary' },
  { key: '1.375', label: 'Light' },
  { key: '1.55', label: 'Moderate' },
  { key: '1.725', label: 'Active' },
];

/** The ARB string for a tool, falling back to the catalogue's English. */
function arb(
  t: TFunction,
  prefix: 'toolName' | 'toolDesc' | 'toolTitle',
  id: string,
  fallback: string,
): string {
  const key = toolLabelKey(prefix, id);
  const out = t(key);
  return out === key ? fallback : out;
}

export function ToolDetailScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const id = useStore((s) => s.activeToolId);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();

  const meta = kToolMeta.find((t) => t.id === id) ?? null;
  const def = id != null ? TOOLS[id] : undefined;
  const units = useMemo(() => (data ? new Units(data.settings) : null), [data]);

  const seed = useMemo(() => {
    const out: Record<string, string> = {};
    if (def == null || units == null || data == null) return out;
    const profile = data.collections.profile;
    for (const inp of def.inputs) {
      // Dart _seedFromProfile: your own numbers beat the generic defaults,
      // and _seedDots starts the three lifts at your best estimated 1RM.
      let metric = inp.metricDefault;
      if (inp.fromProfile === 'weightKg' && profile.weightKg > 0) metric = profile.weightKg;
      else if (inp.fromProfile === 'heightCm' && profile.heightCm > 0) metric = profile.heightCm;
      else if (inp.fromProfile === 'activity' && profile.activity > 0) metric = profile.activity;
      else if (inp.fromProfile === 'age' && profile.age > 0) metric = profile.age;
      if (inp.fromBest != null) {
        const best = bestLift(data.collections.sessions, inp.fromBest);
        if (best > 0) metric = best;
      }
      if (inp.kind === 'wt') out[inp.key] = String(round1(units.toDisplayWeight(metric)));
      else if (inp.kind === 'len') out[inp.key] = String(Math.round(units.isLb ? metric / CM_PER_IN : metric));
      else out[inp.key] = String(metric);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, data, units]);

  const [vals, setVals] = useState<Record<string, string>>({});
  const [sex, setSex] = useState<string | null>(null);

  if (data == null || units == null || def == null || meta == null) return null;
  const curSex = sex ?? data.collections.profile.sex;
  const read = (k: string): string => vals[k] ?? seed[k] ?? '';
  const nums: Record<string, number> = {};
  for (const inp of def.inputs) nums[inp.key] = parseFloat(read(inp.key)) || 0;
  const results = def.compute(nums, units, curSex);

  const lenUnit = units.isLb ? 'in' : 'cm';

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <View style={styles.header}>
          <Pressable onPress={() => store.getState().closeTool()} hitSlop={10}>
            <SvgPathIcon paths={Ic.chevronLeft} size={16} color={c.text} />
          </Pressable>
        </View>
        {/* Dart heads this screen with t.toolTitle(id) -- the long name --
            and t.toolDesc(id), not the catalogue's English. */}
        <Text style={[styles.title, { color: c.text }]}>
          {arb(t, 'toolTitle', meta.id, meta.name)}
        </Text>
        <Text style={[styles.desc, { color: c.textSecondary }]}>
          {arb(t, 'toolDesc', meta.id, meta.desc)}
        </Text>

        {def.needsSex ? (
          <View style={{ marginTop: 18 }}>
            <Segmented
              options={[
                { key: 'male', label: t('male') },
                { key: 'female', label: t('female') },
              ]}
              value={curSex === 'female' ? 'female' : 'male'}
              onChange={setSex}
            />
          </View>
        ) : null}

        <View style={{ marginTop: 10 }}>
          {def.inputs.map((inp) => {
            if (inp.femaleOnly && curSex !== 'female') return null;
            const heading =
              inp.section == null ? null : (
                <Text key={`${inp.key}-h`} style={[styles.groupLabel, { color: c.textTertiary }]}>
                  {t(inp.section).toUpperCase()}
                </Text>
              );
            if (inp.kind === 'activity') {
              return (
                <View key={inp.key} style={styles.fieldBlock}>
                  {heading}
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>{sentenceCase(t(inp.label))}</Text>
                  <View style={{ marginTop: 8 }}>
                    <Segmented options={ACTIVITY_OPTS} value={read(inp.key)} onChange={(k) => setVals((p) => ({ ...p, [inp.key]: k }))} />
                    <Text style={[styles.activityNote, { color: c.textTertiary }]}>{activityLabel(nums[inp.key]!)}</Text>
                  </View>
                </View>
              );
            }
            const unit = inp.kind === 'wt' ? units.units : inp.kind === 'len' ? lenUnit : inp.kind === 'pct' ? '%' : '';
            return (
              <React.Fragment key={inp.key}>
                {heading}
                <View style={[styles.inputRow, { borderBottomColor: c.border }]}>
                  <Text style={[styles.inputLabel, { color: c.text }]}>{sentenceCase(t(inp.label))}</Text>
                  <View style={styles.inputRight}>
                    <TextInput
                      value={read(inp.key)}
                      onChangeText={(next) => setVals((p) => ({ ...p, [inp.key]: next }))}
                      keyboardType="decimal-pad"
                      style={[styles.input, { color: c.text, borderBottomColor: c.border }]}
                    />
                    {unit ? <Text style={[styles.unit, { color: c.textSecondary }]}>{unit}</Text> : null}
                  </View>
                </View>
              </React.Fragment>
            );
          })}

          {/* Dart's note under the inputs: the running total, then the blurb. */}
          {def.totalOf != null ? (
            <Text style={[styles.toolNote, { color: c.textTertiary }]}>
              {t('dotsTotalLine', {
                value: units.weightLabel(units.fromDisplayWeight(def.totalOf.reduce((sum, k) => sum + (nums[k] ?? 0), 0))),
              })}
            </Text>
          ) : null}
          {def.note != null ? (
            <Text style={[styles.toolNote, { color: c.textTertiary }]}>{t(def.note)}</Text>
          ) : null}
        </View>

        <View style={[styles.results, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
          {results.map((r, i) => (
            <View key={`${r.label}-${i}`} style={[styles.resultRow, r.big ? null : { borderTopColor: c.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
              <Text style={[r.big ? styles.bigLabel : styles.resLabel, { color: r.big ? c.textSecondary : c.textTertiary }]}>{r.label}</Text>
              <Text style={[r.big ? styles.bigValue : styles.resValue, { color: r.big ? c.accent : c.text }]}>{r.value}</Text>
              {r.hint != null ? (
                <Text style={[styles.resHint, { color: c.textSecondary }]}>{r.hint}</Text>
              ) : null}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  groupLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3, marginTop: 20, marginBottom: 4 },
  toolNote: { fontSize: 11.5, fontWeight: '500', lineHeight: 16.5, marginTop: 14 },
  resHint: { fontSize: 12, fontWeight: '600', marginTop: 4, width: '100%', textAlign: 'right' },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 24 },
  action: { fontSize: 15, fontWeight: '700' },
  title: { fontSize: 28, fontWeight: '800', marginTop: 8 },
  desc: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  fieldBlock: { paddingVertical: 14 },
  fieldLabel: { fontSize: 13, fontWeight: '700' },
  activityNote: { fontSize: 12, marginTop: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  inputLabel: { fontSize: 15, fontWeight: '600' },
  inputRight: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  input: { fontSize: 18, fontWeight: '700', minWidth: 70, textAlign: 'right', paddingVertical: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  unit: { fontSize: 13, fontWeight: '600', marginBottom: 3 },
  results: { marginTop: 24, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 18 },
  resultRow: { paddingVertical: 10 },
  bigLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  bigValue: { fontSize: 30, fontWeight: '800', marginTop: 4 },
  resLabel: { fontSize: 13 },
  resValue: { fontSize: 15, fontWeight: '700', marginTop: 2 },
});
