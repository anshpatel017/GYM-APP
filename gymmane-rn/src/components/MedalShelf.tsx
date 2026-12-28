import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { store, useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { useT } from '../i18n/useT';
import { kAwardOrder, type AwardId } from '../catalog/awards';
import { awardsList, unseenAwards } from '../stats/awardState';
import { medalAsset } from '../catalog/medalAssets';

/**
 * The horizontal medal rail on the profile, ported from lib/widgets/medal_shelf.dart:
 * earned medals first, then the locked ones, each tappable through to Awards.
 */
export function MedalShelf({ size = 66 }: { size?: number }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();
  if (data == null) return null;

  const list = awardsList(data);
  const byId = new Map(list.map((a) => [a.id, a]));
  // Dart _slot: an accent dot on a medal you have not looked at yet.
  const fresh = new Set(unseenAwards(data));
  const earned = (id: AwardId): boolean => byId.get(id)?.earned === true;
  const order = [...kAwardOrder.filter(earned), ...kAwardOrder.filter((a) => !earned(a))];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.rail}
      style={{ height: size + 32 }}
    >
      {order.map((id) => {
        const award = byId.get(id);
        const won = award?.earned === true;
        const art = medalAsset(id, !won);
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={award?.name ?? id}
            onPress={() => store.getState().goAwards()}
            style={{ width: size + 12, alignItems: 'center' }}
          >
            <View style={{ width: size, height: size }}>
              {art != null ? (
                <Image source={art} style={{ width: size, height: size }} resizeMode="contain" />
              ) : null}
              {fresh.has(id) ? <View style={[styles.fresh, { backgroundColor: c.accent }]} /> : null}
            </View>
            {won ? (
              <Text numberOfLines={2} style={[styles.name, { color: c.textSecondary }]}>
                {award?.name ?? ''}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
      {order.length === 0 ? <Text style={{ color: c.textTertiary }}>{t('awardsTitle')}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rail: { gap: 12, paddingHorizontal: 2, alignItems: 'flex-start' },
  fresh: { position: 'absolute', right: 2, top: 2, width: 9, height: 9, borderRadius: 4.5 },
  name: { fontSize: 9.5, fontWeight: '600', lineHeight: 11, marginTop: 7, textAlign: 'center' },
});
