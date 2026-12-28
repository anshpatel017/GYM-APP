import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { Card, ScreenHeader } from '../../components/kit';
import { useT } from '../../i18n/useT';
import { showToast } from '../../components/Toast';
import { PLAN_TEMPLATE, planRequestText } from '../../services/planRequest';
import { pickTextFile, readClipboardText, writeClipboardText } from '../../platform/clipboard';
import { downloadBytes } from '../../platform/backupFiles';
import { Ph } from '../../icons/Ph';
import { useLocale } from '../../i18n/useT';

const STEP_KEYS = ['aiStepCopy', 'aiStepAsk', 'aiStepPaste'];

/** Routine with AI — fully offline, ported from lib/screens/ai_plan_screen.dart. */
export function AiPlanScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  const [answer, setAnswer] = useState('');
  const [showFormat, setShowFormat] = useState(false);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  // Dart tracks whether the import took as a flag, not by reading the
  // message back - that message is translated.
  const [good, setGood] = useState(false);
  if (data == null) return null;

  const doImport = (): void => {
    const trimmed = answer.trim();
    if (trimmed.length === 0) return;
    const r = store.getState().importPlan(trimmed);
    if (r.routines === 0) {
      setResult(t('nothingToImport'));
      setGood(false);
      return;
    }
    setGood(true);
    const missed = r.missed.length > 0 ? ` · ${t('aiMissing', { n: r.missed.length })}` : '';
    setResult(`${t('routinesAdded', { n: r.routines })} · ${t('exerciseCount', { n: r.added })}${missed}`);
    setAnswer('');
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 140 }}>
        <ScreenHeader title={t('aiRoutine')} onBack={() => store.getState().popRoute('routines')} backLabel={t('routines')} />

        <Text style={[styles.offline, { color: c.sage }]}>{t('fullyOffline').toUpperCase()}</Text>
        <Text style={[styles.intro, { color: c.textSecondary }]}>{t('aiIntro')}</Text>

        <Card style={{ paddingVertical: 8, marginTop: 16 }}>
          {STEP_KEYS.map((key, i) => (
            <View key={key} style={[styles.step, i === STEP_KEYS.length - 1 ? null : { borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
              <View style={[styles.num, { backgroundColor: c.accentSoft }]}>
                <Text style={[styles.numText, { color: c.accent }]}>{i + 1}</Text>
              </View>
              <Text style={[styles.stepText, { color: c.text }]}>{t(key)}</Text>
            </View>
          ))}
        </Card>

        {/* This screen is built around copying the request out, and it was
            reaching for `navigator.clipboard` directly -- which does not
            exist on a phone, so step 1 silently did nothing there. It goes
            through the platform seam now, as the import sheet already did. */}
        <Pressable
          onPress={() => {
            void writeClipboardText(planRequestText(data, t, locale)).then((ok) => {
              setCopied(ok);
              // Dart toasts the copy and nudges you to step 2.
              if (ok) {
                showToast({
                  title: t('copiedDone'),
                  subtitle: t('aiStepAsk'),
                  icon: 'copy',
                  iconWeight: 'fill',
                  accent: 'sage',
                });
              }
            });
          }}
          style={[styles.primary, { backgroundColor: c.accent }]}
        >
          <Text style={[styles.primaryText, { color: c.bg }]}>{copied ? t('copiedDone') : t('copyForAi')}</Text>
        </Pressable>

        {/* Dart's GhostButton: the same request as a file, for an assistant
            you would rather hand a file to. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('shareAsFile')}
          onPress={() => {
            const text = planRequestText(data, t, locale);
            void downloadBytes('gymmane-plan-request.txt', new TextEncoder().encode(text), 'text/plain');
          }}
          style={[styles.ghost, { borderColor: c.border }]}
        >
          <Ph name="shareNetwork" size={16} color={c.text} />
          <Text style={[styles.ghostText, { color: c.text }]}>{t('shareAsFile')}</Text>
        </Pressable>

        <Pressable onPress={() => setShowFormat((v) => !v)} style={{ marginTop: 14 }}>
          <Text style={[styles.link, { color: c.accent }]}>{t('showFormat')}</Text>
        </Pressable>
        {showFormat ? (
          <View style={[styles.codeBox, { backgroundColor: c.bgRaised2, borderColor: c.border }]}>
            <Text style={[styles.code, { color: c.textSecondary }]}>{PLAN_TEMPLATE}</Text>
          </View>
        ) : null}

        <TextInput
          value={answer}
          onChangeText={(t) => {
            setAnswer(t);
            setResult(null);
            setGood(false);
          }}
          placeholder={t('aiPasteHint')}
          placeholderTextColor={c.textTertiary}
          multiline
          style={[styles.textArea, { backgroundColor: c.bgRaised, borderColor: c.border, color: c.text }]}
        />
        {/* Dart's two chips under the box: paste what you copied, or hand
            it the assistant's file. Choose file was missing entirely. */}
        <View style={styles.chipRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('pasteAction')}
            onPress={() => {
              void readClipboardText().then((text) => {
                if (text != null) {
                  setAnswer(text);
                  setResult(null);
                  setGood(false);
                }
              });
            }}
            style={[styles.chip, { backgroundColor: c.bgRaised }]}
          >
            <Ph name="clipboardText" size={15} color={c.textSecondary} />
            <Text style={[styles.chipText, { color: c.text }]}>{t('pasteAction')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('chooseFile')}
            onPress={() => {
              void pickTextFile().then((text) => {
                if (text != null) {
                  setAnswer(text);
                  setResult(null);
                  setGood(false);
                }
              });
            }}
            style={[styles.chip, { backgroundColor: c.bgRaised }]}
          >
            <Ph name="fileArrowUp" size={15} color={c.textSecondary} />
            <Text style={[styles.chipText, { color: c.text }]}>{t('chooseFile')}</Text>
          </Pressable>
        </View>

        {result ? <Text style={[styles.result, { color: c.text }]}>{result}</Text> : null}

        <Pressable
          onPress={doImport}
          style={[styles.primary, { backgroundColor: answer.trim().length === 0 ? c.bgRaised2 : c.accent, marginTop: 20 }]}
        >
          <Text style={[styles.primaryText, { color: answer.trim().length === 0 ? c.textTertiary : c.bg }]}>{t('importAction')}</Text>
        </Pressable>

        {good ? (
          <Pressable onPress={() => store.getState().goRoutines()} style={{ marginTop: 16, alignItems: 'center' }}>
            <Text style={[styles.link, { color: c.accent }]}>{t('routines')}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  offline: { fontSize: 12, fontWeight: '700', letterSpacing: 1.4, marginTop: 10 },
  intro: { fontSize: 13, lineHeight: 20, marginTop: 10 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  num: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  numText: { fontSize: 13, fontWeight: '800' },
  stepText: { fontSize: 13, lineHeight: 18, flex: 1 },
  primary: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  primaryText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
  link: { fontSize: 14, fontWeight: '700' },
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 50,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 10,
  },
  ghostText: { fontSize: 14, fontWeight: '700' },
  chipRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  chipText: { fontSize: 12.5, fontWeight: '600' },
  codeBox: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginTop: 10 },
  code: { fontSize: 12, lineHeight: 17, fontFamily: 'monospace' },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 24, marginBottom: 8 },
  textArea: { minHeight: 140, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14, fontSize: 13, lineHeight: 19, textAlignVertical: 'top', fontFamily: 'monospace' },
  result: { fontSize: 14, fontWeight: '600', lineHeight: 20, marginTop: 16 },
});
