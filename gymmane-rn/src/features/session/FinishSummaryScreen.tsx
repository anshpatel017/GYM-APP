import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { type TFunction } from '../../i18n/useT';
import { Ic, SvgPathIcon } from '../../icons/Ic';
import { PrimaryButton } from '../../components/kit';
import { LevelUpCard } from './LevelUpCard';
import { NextRoutineCard } from './NextRoutineCard';
import { SaveRoutineAction } from './SaveRoutineAction';
import { SessionNamePill } from './SessionNamePill';
import { Entrance } from '../../components/Entrance';
import { RollingText } from '../../components/RollingText';
import { Units } from '../../utils/units';
import { durationLabel } from '../../utils/num';
import { useT } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';

/** Post-workout summary, ported from the finish hero in lib/screens/session_screen.dart. */
export function FinishSummaryScreen(): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const summary = useStore((s) => s.lastFinish);
  const filed = useStore((s) => s.finishedEntry);
  useStore((s) => s.sessionRev); // the name pill renames in place
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  if (data == null || summary == null) return null;

  const units = new Units(data.settings);
  const headline = t(summary.headlineKey);
  const body = t(summary.bodyKey, { prs: summary.prs, streak: summary.streak });

  const tiles: Array<[string, string]> = [
    // Dart's row is DURATION, SETS, VOLUME, in that order.
    [t('duration'), durationLabel(summary.durationSec)],
    [t('setsCaps'), String(summary.sets)],
    [t('volume'), units.volumeLabel(summary.volumeKg)],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 40, paddingHorizontal: 22, paddingBottom: 60 }}
      >
        <Entrance index={0}>
          <View style={[styles.hero, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
            <View style={styles.badge}>
              {summary.prs > 0 ? (
                <Ph name="trophy" weight="fill" size={38} color={c.accent} />
              ) : summary.goalHit ? (
                <Ph name="checkCircle" weight="fill" size={38} color={c.accent} />
              ) : (
                <Ph name="fire" weight="fill" size={38} color={c.accent} />
              )}
            </View>
            <Text style={[styles.headline, { color: c.text }]}>{headline}</Text>
            <Text style={[styles.body, { color: c.textSecondary }]}>{body}</Text>
            {/* Dart _namePill: give the workout a name of its own. */}
            {filed == null ? null : (
              <View style={{ marginTop: 14 }}>
                <SessionNamePill session={filed} />
              </View>
            )}
          </View>
        </Entrance>

        <View style={styles.tiles}>
          {tiles.map(([label, value], i) => (
            <Entrance key={label} index={i + 1} style={styles.tileWrap}>
              <View style={[styles.tile, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
                <Text style={[styles.tileLabel, { color: c.textTertiary }]}>{label}</Text>
                <RollingText value={value} fontSize={22} style={{ ...styles.tileValue, color: c.text }} />
              </View>
            </Entrance>
          ))}
        </View>

        {/* Dart _vsLastCard / _firstTimeCard, in Dart's own order: straight
            under the tiles, before the level-up.

            Dart's gate is `vsLast == null || vsLast > 0`. Null means nothing
            earlier shares an exercise with this workout, so it says "first
            time". A previous volume of zero shows nothing at all, which is
            not an oversight -- the card is a percentage, and there is no
            percentage of nothing. A drop still shows, in grey without a
            plus. */}
        {summary.vsLastKg == null ? (
          <Entrance index={4}>
            <View style={[styles.line, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
              <SvgPathIcon paths={Ic.flame} size={16} color={c.accent} />
              <Text style={[styles.firstTime, { color: c.textSecondary }]}>{t('firstTime')}</Text>
            </View>
          </Entrance>
        ) : summary.vsLastKg > 0 ? (
          <Entrance index={4}>
            <VsLast now={summary.volumeKg} before={summary.vsLastKg} c={c} t={t} />
          </Entrance>
        ) : null}

        {/* Dart _levelUpCard: the step up this workout earned. */}
        <Entrance index={5}>
          <LevelUpCard />
        </Entrance>

        {/* Dart _nextRoutineCard: another routine still due today. */}
        <Entrance index={6}>
          <NextRoutineCard />
        </Entrance>

        {/* Dart's sticker GhostButton: `sets > 0 && fit.sessions.isNotEmpty`,
            opening the editor on the workout just filed. */}
        {summary.sets > 0 && data.collections.sessions.length > 0 ? (
          <Entrance index={7}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('stickerOpen')}
              onPress={() => store.getState().pushRoute('sticker')}
              style={[styles.ghost, { borderColor: c.border }]}
            >
              <Ph name="imageSquare" size={16} color={c.text} />
              <Text style={[styles.ghostText, { color: c.text }]}>{t('stickerOpen')}</Text>
            </Pressable>
          </Entrance>
        ) : null}

        {/* Dart _saveRoutine: keep it, or push the changes back. */}
        <Entrance index={8}>
          <SaveRoutineAction />
        </Entrance>

        <Entrance index={5}>
          <PrimaryButton
            label={t('awardNice')}
            onPress={() => store.getState().dismissFinish()}
            style={{ marginTop: 28 }}
          />
        </Entrance>
      </ScrollView>
    </View>
  );
}

/**
 * Dart _vsLastCard: the trend arrow, "VS LAST TIME", and the change as a
 * percentage of the previous volume -- sage when it is up, plain when down.
 */
function VsLast({
  now,
  before,
  c,
  t,
}: {
  now: number;
  before: number;
  c: GymColors;
  t: TFunction;
}): React.JSX.Element {
  const diff = now - before;
  const up = diff >= 0;
  const pct = Math.round((diff / before) * 100);
  return (
    <View style={[styles.line, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
      <SvgPathIcon paths={Ic.trendUp} size={16} color={up ? c.sage : c.textTertiary} />
      <Text style={[styles.vsLabel, { color: c.textSecondary }]}>{t('vsLastTime')}</Text>
      <Text style={[styles.vsValue, { color: up ? c.sage : c.textSecondary }]}>
        {up ? '+' : ''}
        {pct}%
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Dart SoftCard: radius 16, padding 16 across and 14 down.
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 12,
  },
  firstTime: { flex: 1, fontSize: 13, fontWeight: '500' },
  vsLabel: { flex: 1, fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
  vsValue: { fontSize: 16, fontWeight: '700' },
  hero: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 24, alignItems: 'center' },
  badge: { marginBottom: 10 },
  headline: { fontSize: 26, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 10 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 },
  tileWrap: { flexGrow: 1, minWidth: 100 },
  tile: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14 },
  tileLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  tileValue: { fontSize: 22, fontWeight: '800', marginTop: 4 },
  // Dart GhostButton: an outlined row with an icon and a label.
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
});
