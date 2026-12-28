/** Small shared UI kit for the secondary screens (header, rows, toggle, segmented, stepper). */
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Ph } from '../icons/Ph';
import { Ic, SvgPathIcon, backChevron } from '../icons/Ic';
import { useRtl, useT } from '../i18n/useT';
import { titleCase } from '../utils/format';

/** Port of RoundAction in lib/widgets/ui_kit.dart: a 36px circle, bgRaised or ember. */
export function RoundAction({
  children,
  onPress,
  size = 36,
  filled = false,
  label,
}: {
  children: React.ReactNode;
  onPress: () => void;
  size?: number;
  filled?: boolean;
  label?: string;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: filled ? c.ember : c.bgRaised,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: filled ? c.ember : c.border,
          transform: [{ scale: pressed ? 0.9 : 1 }],
        },
      ]}
    >
      {children}
    </Pressable>
  );
}

/** Port of RoundBtn: a RoundAction holding one 16px SvgPathIcon. */
export function RoundBtn({
  icon,
  onPress,
  iconColor,
  label,
}: {
  icon: readonly { d: string; fill?: boolean; strokeWidth?: number }[];
  onPress: () => void;
  iconColor?: string;
  label?: string;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <RoundAction onPress={onPress} label={label}>
      <SvgPathIcon paths={icon} size={16} color={iconColor ?? c.text} />
    </RoundAction>
  );
}

/**
 * Port of PrimaryButton in lib/widgets/ui_kit.dart: a 56px pill whose label
 * is de-shouted, so the ARB's "CONTINUE" reads "Continue". Every screen here
 * had its own 54px version that printed the key's own capitals.
 */
export function PrimaryButton({
  label,
  onPress,
  bg,
  fg,
  height = 56,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  bg?: string;
  fg?: string;
  height?: number;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const c = useTheme();
  const text = fg ?? c.onEmber;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.primaryButton,
        { height, backgroundColor: bg ?? c.ember },
        style,
      ]}
    >
      {icon != null ? (
        <>
          {icon}
          <View style={{ width: 9 }} />
        </>
      ) : null}
      <Text numberOfLines={1} style={[styles.primaryButtonText, { color: text }]}>
        {titleCase(label)}
      </Text>
    </Pressable>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  backLabel,
  titleSize = 20,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  /** Accessibility label for the round back button (the glyph carries no text). */
  backLabel?: string;
  titleSize?: number;
  right?: React.ReactNode;
}): React.JSX.Element {
  const c = useTheme();
  const rtl = useRtl();
  return (
    <View style={styles.headerRow}>
      {onBack ? <RoundBtn icon={backChevron(rtl)} onPress={onBack} label={backLabel ?? 'Back'} /> : null}
      <View style={{ flex: 1, marginLeft: onBack ? 12 : 0 }}>
        {/* Dart ScreenTitle runs every header title through titleCase. */}
        <Text numberOfLines={1} style={[styles.title, { color: c.text, fontSize: titleSize }]}>
          {titleCase(title)}
        </Text>
        {subtitle ? <Text style={[styles.subtitle, { color: c.textSecondary }]}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/**
 * Port of SearchField in lib/widgets/ui_kit.dart: a 48px pill holding a 16px
 * magnifier, the input, and a round clear button once there is text.
 */
export function SearchField({
  value,
  onChange,
  placeholder,
  color,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  color?: string;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={[styles.searchField, { backgroundColor: color ?? c.bgRaised }]}>
      <SvgPathIcon paths={Ic.search} size={16} color={c.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.textSecondary}
        selectionColor={c.accent}
        style={[styles.searchInput, { color: c.text }]}
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear"
          onPress={() => onChange('')}
          style={styles.searchClear}
        >
          <View style={[styles.searchClearDot, { backgroundColor: c.bgRaised2 }]}>
            <SvgPathIcon paths={Ic.close} size={10} color={c.textSecondary} />
          </View>
        </Pressable>
      ) : (
        <View style={{ width: 10 }} />
      )}
    </View>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }): React.JSX.Element {
  const c = useTheme();
  return <Text style={[styles.sectionLabel, { color: c.textTertiary }]}>{children}</Text>;
}

export function Card({ children, style }: { children: React.ReactNode; style?: object }): React.JSX.Element {
  const c = useTheme();
  return <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }, style]}>{children}</View>;
}

export function ToggleRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: c.border }]}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={[styles.rowLabel, { color: c.text }]}>{label}</Text>
        {hint ? <Text style={[styles.rowHint, { color: c.textTertiary }]}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: c.mutedFill, true: c.accent }}
        thumbColor="#ffffff"
      />
    </View>
  );
}

export function LinkRow({
  label,
  value,
  onPress,
}: {
  label: string;
  value?: string;
  onPress: () => void;
}): React.JSX.Element {
  const c = useTheme();
  const rtl = useRtl();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.row, { borderBottomColor: c.border }]}
    >
      <Text style={[styles.rowLabel, { color: c.text, flex: 1 }]}>{label}</Text>
      {value ? <Text style={[styles.rowValue, { color: c.textSecondary }]}>{value}</Text> : null}
      <Ph name={rtl ? 'caretLeft' : 'caretRight'} size={15} color={c.textTertiary} />
    </Pressable>
  );
}

export function Segmented({
  options,
  value,
  onChange,
}: {
  options: Array<{ key: string; label: string }>;
  value: string;
  onChange: (key: string) => void;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: c.bgRaised2, borderColor: c.border }]}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={[styles.segmentItem, on ? { backgroundColor: c.accent } : null]}
          >
            <Text style={[styles.segmentText, { color: on ? c.bg : c.textSecondary }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({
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
        <Ph name="minus" weight="bold" size={15} color={c.text} />
      </Pressable>
      <Text style={[styles.stepVal, { color: c.text }]}>{display}</Text>
      <Pressable onPress={onInc} hitSlop={6} style={[styles.stepBtn, { backgroundColor: c.bgRaised2 }]}>
        <Ph name="plus" weight="bold" size={15} color={c.text} />
      </Pressable>
    </View>
  );
}

export function StepperRow({
  label,
  display,
  onDec,
  onInc,
}: {
  label: string;
  display: string;
  onDec: () => void;
  onInc: () => void;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: c.border }]}>
      <Text style={[styles.rowLabel, { color: c.text, flex: 1 }]}>{label}</Text>
      <Stepper display={display} onDec={onDec} onInc={onInc} />
    </View>
  );
}

const styles = StyleSheet.create({
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 100,
    paddingHorizontal: 16,
  },
  primaryButtonText: { fontSize: 15.5, fontWeight: '700', letterSpacing: 0.2 },
  headerRow: { flexDirection: 'row', alignItems: 'center', minHeight: 36, marginBottom: 6 },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: 2 },
  subtitle: { fontSize: 12.5, fontWeight: '500', marginTop: 2 },
  searchField: { height: 48, flexDirection: 'row', alignItems: 'center', borderRadius: 100, paddingLeft: 16, paddingRight: 6 },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 14, fontWeight: '500', paddingVertical: 0 },
  searchClear: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' },
  searchClearDot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  sectionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 24, marginBottom: 8 },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowHint: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  rowValue: { fontSize: 14, fontWeight: '600', marginRight: 8 },
  chevron: { fontSize: 20 },
  segment: { flexDirection: 'row', borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, padding: 3, gap: 3 },
  segmentItem: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  segmentText: { fontSize: 13, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  stepSign: { fontSize: 17, fontWeight: '800' },
  stepVal: { fontSize: 15, fontWeight: '700', minWidth: 54, textAlign: 'center' },
});

/** Port of askConfirm in lib/widgets/dialogs.dart: title, body, cancel + confirm. */
export function ConfirmSheet({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger = true,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}): React.JSX.Element | null {
  const c = useTheme();
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={confirmStyles.scrim} onPress={onCancel} />
      <View style={confirmStyles.center} pointerEvents="box-none">
        <View style={[confirmStyles.dialog, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
          <Text style={[confirmStyles.title, { color: c.text }]}>{title}</Text>
          <Text style={[confirmStyles.body, { color: c.textSecondary }]}>{body}</Text>
          <View style={confirmStyles.actions}>
            <Pressable accessibilityRole="button" onPress={onCancel} style={confirmStyles.action}>
              <Text style={[confirmStyles.cancel, { color: c.textSecondary }]}>{cancelLabel}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onConfirm} style={confirmStyles.action}>
              <Text style={[confirmStyles.confirm, { color: danger ? c.danger : c.accent }]}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/**
 * Dart askText (lib/widgets/dialogs.dart): a one-field prompt. The initial
 * text comes up selected, Save trims it, and an empty answer counts as a
 * cancel, so onSubmit only ever sees a real name.
 */
export function AskTextSheet({
  visible,
  title,
  initial = '',
  hint = '',
  onSubmit,
  onCancel,
}: {
  visible: boolean;
  title: string;
  initial?: string;
  hint?: string;
  onSubmit: (text: string) => void;
  onCancel: () => void;
}): React.JSX.Element | null {
  const c = useTheme();
  const t = useT();
  const [text, setText] = useState(initial);
  // Dart builds the controller fresh each time the dialog opens.
  useEffect(() => {
    if (visible) setText(initial);
  }, [visible, initial]);
  if (!visible) return null;

  const done = (): void => {
    const clean = text.trim();
    if (clean.length === 0) onCancel();
    else onSubmit(clean);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={confirmStyles.scrim} onPress={onCancel} />
      <View style={confirmStyles.center} pointerEvents="box-none">
        <View style={[confirmStyles.dialog, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
          <Text style={[askStyles.title, { color: c.text }]}>{title}</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            autoFocus
            selectTextOnFocus
            placeholder={hint}
            placeholderTextColor={c.textTertiary}
            onSubmitEditing={done}
            style={[askStyles.field, { color: c.text, borderBottomColor: c.border }]}
          />
          <View style={confirmStyles.actions}>
            <Pressable accessibilityRole="button" onPress={onCancel} style={confirmStyles.action}>
              <Text style={[confirmStyles.cancel, { color: c.textSecondary }]}>{t('cancel')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={done} style={confirmStyles.action}>
              <Text style={[confirmStyles.confirm, { color: c.accent }]}>{t('save')}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const askStyles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '700' },
  field: { fontSize: 15, paddingVertical: 10, marginTop: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});

const confirmStyles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)' },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 28 },
  dialog: { width: '100%', maxWidth: 380, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 22 },
  title: { fontSize: 19, fontWeight: '800' },
  body: { fontSize: 13.5, fontWeight: '500', lineHeight: 19.5, marginTop: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 20 },
  action: { paddingHorizontal: 14, paddingVertical: 10 },
  cancel: { fontSize: 14, fontWeight: '600' },
  confirm: { fontSize: 14, fontWeight: '800' },
});
