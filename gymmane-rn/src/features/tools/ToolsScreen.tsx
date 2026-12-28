import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { Ph, type PhName } from '../../icons/Ph';
import { kFolderHues } from '../../state/routineLogic';
import { ScreenHeader } from '../../components/kit';
import { kToolMeta, toolLabelKey } from '../../catalog/exercises';

/** Tools & calculators, ported from lib/screens/tools_screen.dart. */
export function ToolsScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <ScreenHeader
          title={t('tools')}
          subtitle={t('calculatorsCount', { n: kToolMeta.length })}
          onBack={() => store.getState().popRoute('home')}
        />
        <View style={styles.grid}>
          {kToolMeta.map((tool, i) => (
            <Pressable
              key={tool.id}
              accessibilityRole="button"
              accessibilityLabel={label(t, 'toolName', tool.id, tool.name)}
              onPress={() => store.getState().openTool(tool.id)}
              style={[styles.tile, { backgroundColor: c.bgRaised, borderColor: c.border }]}
            >
              {/* Flutter draws a bespoke illustration per tool (tool_art.dart);
                  this is an icon in the same folder hue — see PARITY_TASKS. */}
              <View style={[styles.art, { backgroundColor: withAlpha(hueFor(i), 0.16) }]}>
                <Ph name={TOOL_ICON[tool.id] ?? 'circlesThree'} size={20} color={hueFor(i)} />
              </View>
              {/* Dart t.toolName / t.toolDesc: the catalogue's English is the
                  fallback, not the label. */}
              <Text style={[styles.name, { color: c.text }]}>
                {label(t, 'toolName', tool.id, tool.name)}
              </Text>
              <Text style={[styles.desc, { color: c.textTertiary }]} numberOfLines={2}>
                {label(t, 'toolDesc', tool.id, tool.desc)}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

/** The ARB string for a tool, falling back to the catalogue's English. */
function label(
  t: ReturnType<typeof useT>,
  prefix: 'toolName' | 'toolDesc' | 'toolTitle',
  id: string,
  fallback: string,
): string {
  const key = toolLabelKey(prefix, id);
  const out = t(key);
  return out === key ? fallback : out;
}

/** One Phosphor glyph per calculator, in the id order the catalog ships. */
const TOOL_ICON: Record<string, PhName> = {
  rm: 'barbell',
  bmi: 'scales',
  cal: 'fire',
  bf: 'gauge',
  ffmi: 'ruler',
  plate: 'circlesThree',
  warmup: 'timer',
  rpe: 'target',
  dots: 'medal',
  wilks: 'medal',
};

/** Dart tool_art tints each drawing with a folder hue, cycling through them. */
function hueFor(i: number): string {
  return kFolderHues[i % kFolderHues.length] as string;
}

function withAlpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return hex;
  return `rgba(${parseInt(m[1] as string, 16)}, ${parseInt(m[2] as string, 16)}, ${parseInt(m[3] as string, 16)}, ${a})`;
}

const styles = StyleSheet.create({
  art: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  tile: { width: '47%', flexGrow: 1, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16, minHeight: 92 },
  name: { fontSize: 16, fontWeight: '800' },
  desc: { fontSize: 12, lineHeight: 16, marginTop: 6 },
});
