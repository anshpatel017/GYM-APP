import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { kMuscles } from '../../catalog/muscles';
import { kDifficulties, kEquipment } from '../../catalog/exercises';
import { difficultyLabel, equipmentLabel, muscleLabel } from '../../catalog/labels';
import { type Exercise } from '../../models/exercise';

/**
 * Add or edit one of your own exercises, ported from showCreateExerciseSheet in
 * lib/screens/exercises_screen.dart: name, primary muscle, secondaries,
 * equipment, level, how it is logged, and optional steps.
 */
export function CreateExerciseSheet({
  editing,
  initialName = '',
  onClose,
  onSaved,
}: {
  editing?: Exercise;
  initialName?: string;
  onClose: () => void;
  onSaved?: (id: string) => void;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();

  const [name, setName] = useState(editing?.name ?? initialName.trim());
  const [primary, setPrimary] = useState(editing?.primary ?? kMuscles[0]!.id);
  const [secondary, setSecondary] = useState<string[]>(editing?.secondary ?? []);
  const [equipment, setEquipment] = useState(editing?.equipment ?? kEquipment[0]!);
  const [difficulty, setDifficulty] = useState(editing?.difficulty ?? kDifficulties[0]!);
  const [mode, setMode] = useState(editing?.mode ?? '');
  const [steps, setSteps] = useState((editing?.steps ?? []).join('\n'));
  const [touched, setTouched] = useState(false);

  const missing = name.trim() === '';

  const save = (): void => {
    if (missing) {
      setTouched(true);
      return;
    }
    const input = {
      name,
      primary,
      equipment,
      difficulty,
      secondary,
      mode,
      steps: steps.split('\n'),
    };
    if (editing != null) {
      store.getState().updateCustomExercise(editing.id, input);
      onSaved?.(editing.id);
    } else {
      const id = store.getState().addCustomExercise(input);
      if (id !== '') onSaved?.(id);
    }
    onClose();
  };

  const toggleSecondary = (id: string): void =>
    setSecondary((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>
          {editing == null ? t('newExercise') : t('editExercise')}
        </Text>

        <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingTop: 14, paddingBottom: 8 }}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t('exerciseName')}
            placeholderTextColor={c.textTertiary}
            selectionColor={c.accent}
            style={[styles.input, { color: c.text, backgroundColor: c.bgRaised2 }]}
          />
          {touched && missing ? (
            <Text style={[styles.error, { color: c.danger }]}>{t('exerciseNameMissing')}</Text>
          ) : null}

          <Label c={c}>{t('muscleFilter')}</Label>
          <Chips
            c={c}
            items={kMuscles.map((m) => [m.id, muscleLabel(m.id, t)] as const)}
            isOn={(id) => id === primary}
            onPick={(id) => {
              setPrimary(id);
              setSecondary((prev) => prev.filter((m) => m !== id));
            }}
          />

          <Label c={c}>{t('secondaryLabel')}</Label>
          <Chips
            c={c}
            items={kMuscles.filter((m) => m.id !== primary).map((m) => [m.id, muscleLabel(m.id, t)] as const)}
            isOn={(id) => secondary.includes(id)}
            onPick={toggleSecondary}
          />

          <Label c={c}>{t('equipmentLabel')}</Label>
          <Chips
            c={c}
            items={kEquipment.map((e) => [e, equipmentLabel(e, t)] as const)}
            isOn={(e) => e === equipment}
            onPick={setEquipment}
          />

          <Label c={c}>{t('levelFilter')}</Label>
          <Chips
            c={c}
            items={kDifficulties.map((d) => [d, difficultyLabel(d, t)] as const)}
            isOn={(d) => d === difficulty}
            onPick={setDifficulty}
          />

          <Label c={c}>{t('exerciseTypeLabel')}</Label>
          <Chips
            c={c}
            items={[
              ['', t('typeReps')],
              ['time', t('typeTime')],
              ['cardio', t('typeCardio')],
            ]}
            isOn={(m) => m === mode}
            onPick={setMode}
          />

          <Label c={c}>{t('addSteps')}</Label>
          <TextInput
            value={steps}
            onChangeText={setSteps}
            multiline
            placeholder={t('addSteps')}
            placeholderTextColor={c.textTertiary}
            selectionColor={c.accent}
            style={[styles.steps, { color: c.text, backgroundColor: c.bgRaised2 }]}
          />
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('save')}
          onPress={save}
          style={[styles.save, { backgroundColor: missing ? c.mutedFill : c.accent }]}
        >
          <Text style={[styles.saveText, { color: missing ? c.textTertiary : c.bg }]}>{t('save')}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

function Label({ c, children }: { c: ReturnType<typeof useTheme>; children: React.ReactNode }): React.JSX.Element {
  return <Text style={[styles.label, { color: c.textTertiary }]}>{String(children).toUpperCase()}</Text>;
}

function Chips({
  c,
  items,
  isOn,
  onPick,
}: {
  c: ReturnType<typeof useTheme>;
  items: ReadonlyArray<readonly [string, string]>;
  isOn: (id: string) => boolean;
  onPick: (id: string) => void;
}): React.JSX.Element {
  return (
    <View style={styles.chips}>
      {items.map(([id, label]) => {
        const on = isOn(id);
        return (
          <Pressable
            key={id || 'none'}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            onPress={() => onPick(id)}
            style={[styles.chip, { backgroundColor: on ? c.ember : c.bgRaised2 }]}
          >
            <Text style={[styles.chipText, { color: on ? c.onEmber : c.textSecondary }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  title: { fontSize: 19, fontWeight: '800' },
  input: { height: 48, borderRadius: 14, paddingHorizontal: 14, fontSize: 15, fontWeight: '500' },
  error: { fontSize: 12.5, fontWeight: '600', marginTop: 6 },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, marginTop: 16, marginBottom: 8, marginLeft: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderRadius: 100, paddingHorizontal: 13, paddingVertical: 8 },
  chipText: { fontSize: 12.5, fontWeight: '700' },
  steps: { minHeight: 90, borderRadius: 14, padding: 14, fontSize: 14, textAlignVertical: 'top' },
  save: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  saveText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
});
