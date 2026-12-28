import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { Ph, type PhName } from '../icons/Ph';

/** Port of _sectionLabel + _group in lib/screens/settings_screen.dart. */
export function PrefGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={[styles.sectionLabel, { color: c.textTertiary }]}>{label.toUpperCase()}</Text>
      <View style={[styles.card, { backgroundColor: c.bgRaised }]}>{children}</View>
    </View>
  );
}

/** Port of _rowIcon: a 22-wide slot holding a 19px glyph. */
function RowIcon({ name }: { name: PhName }): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={styles.rowIcon}>
      <Ph name={name} size={19} color={c.textSecondary} />
    </View>
  );
}

/** Port of _prefRow: icon + label (+ hint) + a control on the right. */
export function PrefRow({
  icon,
  label,
  hint,
  onPress,
  children,
}: {
  icon: PhName;
  label: string;
  hint?: string;
  onPress?: () => void;
  children?: React.ReactNode;
}): React.JSX.Element {
  const c = useTheme();
  const body = (
    <View style={hint == null ? styles.row : styles.rowHinted}>
      <RowIcon name={icon} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, { color: c.text }]}>{label}</Text>
        {hint != null ? <Text style={[styles.hint, { color: c.textSecondary }]}>{hint}</Text> : null}
      </View>
      {children != null ? <View style={{ marginLeft: 12 }}>{children}</View> : null}
    </View>
  );
  if (onPress == null) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      {body}
    </Pressable>
  );
}

/** Port of TinySwitch: a 42x24 pill with a sliding knob. */
export function TinySwitch({ on }: { on: boolean }): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={[styles.switchTrack, { backgroundColor: on ? c.ember : c.mutedFill }]}>
      <View
        style={[
          styles.switchKnob,
          { backgroundColor: on ? c.onEmber : c.textSecondary, alignSelf: on ? 'flex-end' : 'flex-start' },
        ]}
      />
    </View>
  );
}

/** Port of SegToggle: a small inline two-or-three-way switch. */
export function SegToggle({
  options,
  value,
  onPick,
}: {
  options: Array<{ key: string; label: string }>;
  value: string;
  onPick: (key: string) => void;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={[styles.seg, { backgroundColor: c.bgRaised2 }]}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            onPress={() => onPick(o.key)}
            style={[styles.segItem, on ? { backgroundColor: c.ember } : null]}
          >
            <Text style={[styles.segText, { color: on ? c.onEmber : c.textSecondary }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export interface ChoiceOption {
  key: string;
  label: string;
  icon: PhName;
}

/**
 * Port of _choiceRow + _choiceSheet: the row shows the current label and a
 * caret, and tapping it opens a bottom sheet of options.
 */
export function ChoiceRow({
  icon,
  label,
  options,
  value,
  onPick,
  hint,
  rowHint,
}: {
  icon: PhName;
  label: string;
  options: ChoiceOption[];
  value: string;
  onPick: (key: string) => void;
  /** Explanatory line inside the sheet. */
  hint?: string;
  /** Explanatory line under the row itself. */
  rowHint?: string;
}): React.JSX.Element {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const shown = options.find((o) => o.key === value) ?? options[0];

  return (
    <>
      <PrefRow icon={icon} label={label} hint={rowHint} onPress={() => setOpen(true)}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text numberOfLines={1} style={[styles.value, { color: c.textSecondary }]}>
            {shown?.label ?? ''}
          </Text>
          <Ph name="caretRight" size={15} color={c.textTertiary} />
        </View>
      </PrefRow>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.scrim} onPress={() => setOpen(false)} />
        <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
          <View style={[styles.grabber, { backgroundColor: c.border }]} />
          <Text style={[styles.sheetTitle, { color: c.text }]}>{label}</Text>
          {hint != null ? <Text style={[styles.sheetHint, { color: c.textSecondary }]}>{hint}</Text> : null}
          <ScrollView style={{ maxHeight: 360 }}>
            {options.map((o) => {
              const on = o.key === value;
              return (
                <Pressable
                  key={o.key}
                  accessibilityRole="button"
                  accessibilityLabel={o.label}
                  onPress={() => {
                    onPick(o.key);
                    setOpen(false);
                  }}
                  style={[styles.option, { borderColor: on ? c.ember : c.border }]}
                >
                  <Ph name={o.icon} size={18} color={on ? c.ember : c.textSecondary} />
                  <Text style={[styles.optionLabel, { color: on ? c.text : c.textSecondary }]}>{o.label}</Text>
                  {on ? <Ph name="check" weight="bold" size={15} color={c.ember} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

/** Port of _linkGroup: a rounded card of tappable rows, one optionally red. */
export function LinkGroup({
  items,
  danger,
}: {
  items: Array<{ icon: PhName; label: string; onPress: () => void }>;
  danger?: number;
}): React.JSX.Element {
  const c = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.bgRaised, marginTop: 8 }]}>
      {items.map((it, i) => {
        const red = danger === i;
        return (
          <Pressable
            key={it.label}
            accessibilityRole="button"
            accessibilityLabel={it.label}
            onPress={it.onPress}
            style={styles.row}
          >
            <View style={styles.rowIcon}>
              <Ph name={it.icon} size={19} color={red ? c.danger : c.textSecondary} />
            </View>
            <Text style={[styles.label, { color: red ? c.danger : c.text, flex: 1 }]}>{it.label}</Text>
            <Ph name="caretRight" size={15} color={c.textTertiary} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3, marginBottom: 8 },
  card: { borderRadius: 20, paddingHorizontal: 16, overflow: 'hidden' },
  row: { height: 52, flexDirection: 'row', alignItems: 'center' },
  rowHinted: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  rowIcon: { width: 22, marginRight: 14, alignItems: 'center' },
  label: { fontSize: 14.5, fontWeight: '500' },
  hint: { fontSize: 11.5, fontWeight: '500', marginTop: 3, lineHeight: 15 },
  value: { fontSize: 13, fontWeight: '600', maxWidth: 128, marginRight: 6, textAlign: 'right' },
  switchTrack: { width: 42, height: 24, borderRadius: 12, padding: 3, justifyContent: 'center' },
  switchKnob: { width: 18, height: 18, borderRadius: 9 },
  seg: { flexDirection: 'row', borderRadius: 10, padding: 2, gap: 2 },
  segItem: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  segText: { fontSize: 12.5, fontWeight: '700' },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  sheetHint: { fontSize: 13, fontWeight: '500', marginTop: 6, lineHeight: 18 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginTop: 10,
  },
  optionLabel: { fontSize: 14.5, fontWeight: '600', flex: 1 },
});
