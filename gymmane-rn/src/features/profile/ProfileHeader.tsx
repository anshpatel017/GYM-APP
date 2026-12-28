import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { store, useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { type GymColors } from '../../theme/tokens';
import { Units } from '../../utils/units';
import { useT } from '../../i18n/useT';
import { Ph } from '../../icons/Ph';
import { ProfileAvatar, ProfileBanner } from '../../components/ProfileAvatar';
import { RollingText } from '../../components/RollingText';
import {
  athleteLevel,
  liftedSpanOf,
  profileHandle,
  sessionsToNextLevel,
  totalSets,
  trainedSpan,
  totalVolumeKg,
} from '../../stats/stats';
import { streak } from '../../state/selectors';

/** Dart badgeColor in profile_screen.dart. */
export function badgeColor(id: string): string {
  if (id === 'blue') return '#4A9EEB';
  if (id === 'green') return '#54B979';
  return '#E8B84B';
}

/** Dart _ProfileHeader._banner. */
const BANNER = 176;

/**
 * The profile header from lib/screens/profile_screen.dart: the banner, the
 * share and settings buttons over it, and the identity block that sits on
 * its lower edge — avatar, Edit profile pill, name with its badge, handle
 * and bodyweight, then the level chip.
 *
 * Dart pins this as a SliverPersistentHeader that collapses into a compact
 * name row as you scroll. RN keeps the full block and lets it scroll away;
 * that difference is recorded in docs/PARITY_TASKS.md.
 */
export function ProfileHeader({ onEdit, onShare }: { onEdit: () => void; onShare: () => void }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  if (data == null) return null;

  const p = data.collections.profile;
  const units = new Units(data.settings);
  const gamification = data.settings.gamification;

  return (
    <View style={{ paddingTop: BANNER - 18 }}>
      {/* The banner fills the top; the gradient hands it over to the page. */}
      <View style={[styles.banner, { height: BANNER, backgroundColor: c.bgRaised }]}>
        <ProfileBanner height={BANNER} />
        <Svg style={StyleSheet.absoluteFill} width="100%" height={BANNER}>
          <Defs>
            <LinearGradient id="profileFade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.bg} stopOpacity={0.18} />
              <Stop offset="0.38" stopColor={c.bg} stopOpacity={0.1} />
              <Stop offset="0.78" stopColor={c.bg} stopOpacity={0.55} />
              <Stop offset="1" stopColor={c.bg} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height={BANNER} fill="url(#profileFade)" />
        </Svg>
      </View>

      <View style={[styles.actions, { top: insets.top + 9 }]}>
        <RoundOverlay label={t('share')} icon="shareNetwork" onPress={onShare} />
        <View style={{ width: 10 }} />
        <RoundOverlay
          label={t('settings')}
          icon="gearSix"
          onPress={() => store.getState().goPreferences()}
        />
      </View>

      <View style={styles.identity}>
        <View style={styles.identityTop}>
          <ProfileAvatar size={76} />
          <View style={{ flex: 1 }} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('editProfile')}
            onPress={onEdit}
            style={[styles.editPill, { backgroundColor: c.bgRaised2 }]}
          >
            <Text style={[styles.editText, { color: c.text }]}>{t('editProfile')}</Text>
          </Pressable>
        </View>
        <View style={{ height: 13 }} />
        <View style={styles.nameRow}>
          <Text numberOfLines={1} style={[styles.name, { color: c.text, flexShrink: 1 }]}>
            {p.name}
          </Text>
          {p.badge !== '' ? (
            <>
              <View style={{ width: 7 }} />
              <Ph name="sealCheck" weight="fill" size={19} color={badgeColor(p.badge)} />
            </>
          ) : null}
        </View>
        <Text numberOfLines={1} style={[styles.handle, { color: c.textSecondary }]}>
          {`@${profileHandle(data)}  ·  ${units.weightLabel(p.weightKg)}`}
        </Text>
        {gamification ? (
          <View style={styles.levelRow}>
            <View style={[styles.levelChip, { backgroundColor: c.bgRaised2 }]}>
              <Text style={[styles.levelText, { color: c.text }]}>
                {t('levelShort', { n: athleteLevel(data.collections.sessions.length) })}
              </Text>
            </View>
            <View style={{ width: 8 }} />
            <Text numberOfLines={1} style={[styles.toNext, { color: c.textTertiary, flexShrink: 1 }]}>
              {t('levelToNext', {
                n: sessionsToNextLevel(data.collections.sessions),
                next: athleteLevel(data.collections.sessions.length) + 1,
              })}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Dart _ProfileHeader._round: a dark disc over the banner. */
function RoundOverlay({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: 'shareNetwork' | 'gearSix';
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.round}
    >
      <Ph name={icon} size={18} color="#ffffff" />
    </Pressable>
  );
}

/**
 * Dart _stats: five all-time figures on one scrolling line, each a small
 * caps label over a value with its unit beside it.
 */
export function ProfileStats({ c }: { c: GymColors }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const t = useT();
  if (data == null) return null;

  const sessions = data.collections.sessions;
  const units = new Units(data.settings);
  const trained = trainedSpan(sessions);
  const lifted = liftedSpanOf(totalVolumeKg(sessions), units);
  const items: Array<[string, string, string]> = [
    [t('statWorkouts'), String(sessions.length), ''],
    [t('statTrained'), trained[0], trained[1]],
    [t('statSets'), String(totalSets(sessions)), ''],
    [t('statLifted'), lifted[0], lifted[1]],
    [t('statStreak'), String(streak(data)), t('statDays')],
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.statsScroll}
      contentContainerStyle={styles.statsRow}
    >
      {items.map(([label, value, unit], i) => (
        <View key={label} style={{ marginLeft: i === 0 ? 0 : 28 }}>
          <Text style={[styles.statLabel, { color: c.textTertiary }]}>{label.toUpperCase()}</Text>
          <View style={{ height: 7 }} />
          <View style={styles.statValueRow}>
            <RollingText value={value} fontSize={23} style={{ ...styles.statValue, color: c.text }} />
            {unit !== '' ? (
              <Text style={[styles.statUnit, { color: c.textSecondary }]}>{unit}</Text>
            ) : null}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  banner: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  actions: { position: 'absolute', right: 16, flexDirection: 'row', alignItems: 'center' },
  round: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: { paddingHorizontal: 20, paddingBottom: 18 },
  identityTop: { flexDirection: 'row', alignItems: 'flex-end' },
  editPill: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 100 },
  editText: { fontSize: 13.5, fontWeight: '600' },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  name: { fontSize: 24, fontWeight: '800' },
  handle: { fontSize: 13, fontWeight: '500', marginTop: 4 },
  levelRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  levelChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 100 },
  levelText: { fontSize: 12, fontWeight: '700' },
  toNext: { fontSize: 12, fontWeight: '500' },
  statsScroll: { flexGrow: 0, flexShrink: 0, marginTop: 6 },
  statsRow: { flexDirection: 'row', alignItems: 'center', height: 52, paddingHorizontal: 20 },
  statLabel: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0.9 },
  statValueRow: { flexDirection: 'row', alignItems: 'flex-end' },
  statValue: { fontSize: 23, fontWeight: '800' },
  statUnit: { fontSize: 12, fontWeight: '500', marginLeft: 4, marginBottom: 2 },
});
