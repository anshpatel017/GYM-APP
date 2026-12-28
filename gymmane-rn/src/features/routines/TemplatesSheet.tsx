import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT, type TFunction } from '../../i18n/useT';
import { kProgramTemplates, type ProgramTemplate } from '../../catalog/programTemplates';
import { Ph } from '../../icons/Ph';

/** Dart templateBlurb(id): the ARB key that describes each programme. */
const BLURB_KEY: Record<string, string> = {
  fullbody: 'tplFullbody',
  ppl: 'tplPpl',
  upperlower: 'tplUpperlower',
  abcd: 'tplAbcd',
  abcde: 'tplAbcde',
  stronglifts: 'tplStronglifts',
  startingstrength: 'tplStartingstrength',
  rr: 'tplRr',
};

function blurb(id: string, t: TFunction): string {
  return t(BLURB_KEY[id] ?? 'tplHome');
}

/**
 * Ready-made programmes, ported from the template sheet in
 * lib/screens/routines_screen.dart. Picking one builds its routines out of your
 * own library and, when the week is still empty, schedules them.
 */
export function TemplatesSheet({
  onClose,
  onApplied,
}: {
  onClose: () => void;
  onApplied: (made: number, name: string) => void;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();

  const apply = (template: ProgramTemplate): void => {
    const made = store.getState().applyTemplate(template);
    onClose();
    if (made > 0) onApplied(made, template.name);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text style={[styles.title, { color: c.text }]}>{t('templates')}</Text>
        <Text style={[styles.hint, { color: c.textSecondary }]}>{t('templatesHint')}</Text>

        <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingTop: 16 }}>
          {kProgramTemplates.map((template) => (
            <Pressable
              key={template.id}
              accessibilityRole="button"
              accessibilityLabel={template.name}
              onPress={() => apply(template)}
              style={[styles.card, { backgroundColor: c.bgRaised2 }]}
            >
              <View style={[styles.badge, { backgroundColor: c.emberSoft }]}>
                <Ph name="stack" size={20} color={c.ember} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: c.text }]}>{template.name}</Text>
                <Text style={[styles.blurb, { color: c.textSecondary }]}>{blurb(template.id, t)}</Text>
                {/* Dart dayCount: how many days a week the programme runs. */}
                <Text style={[styles.days, { color: c.textTertiary }]}>
                  {t('dayCount', { n: template.days.length })}
                </Text>
              </View>
              <Ph name="plus" size={16} color={c.textSecondary} />
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  title: { fontSize: 19, fontWeight: '800' },
  hint: { fontSize: 12.5, fontWeight: '500', lineHeight: 18, marginTop: 4 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  badge: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 15, fontWeight: '700', letterSpacing: 0.5 },
  blurb: { fontSize: 12, fontWeight: '500', lineHeight: 16, marginTop: 2 },
  days: { fontSize: 11, fontWeight: '500', marginTop: 4 },
});
