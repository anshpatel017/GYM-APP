import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type Svg from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/useStore';
import { useTheme } from '../../theme/ThemeProvider';
import { useT } from '../../i18n/useT';
import { SHARE_CARD, ShareCard, type ShareKind } from '../../components/ShareCard';
import { SegToggle } from '../../components/prefs';
import { availableShareKinds, resolveShareKind } from '../../services/shareKinds';
import { shareCardImage } from '../../platform/shareImage';
import { showToast } from '../../state/toast';
import { Ph } from '../../icons/Ph';

/**
 * The share sheet from share_sheet.dart: pick a card and preview it.
 *
 * Dart's `_available` only offers the compare card when there is a pair to
 * compare, and falls back to the first kind when the current one is not in
 * that list -- so opening the sheet at `compare` from a timeline that has
 * since lost an entry lands on Streak rather than on an empty card.
 *
 * Dart's `_share()` captures the card at pixelRatio 3, writes a PNG to the
 * temp directory and hands it to the OS, toasting `shareFailed` if any of
 * that goes wrong, with a `_busy` flag so a second tap cannot start a second
 * capture. All of that is here; the capture itself is react-native-svg's
 * `toDataURL`, which is why the card is an SVG tree.
 */
export function ShareSheet({
  onClose,
  initial = 'streak',
}: {
  onClose: () => void;
  /** Dart showShareSheet's `initial`; the Compare screen opens at 'compare'. */
  initial?: ShareKind;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const t = useT();
  const shots = useStore((st) => st.data?.collections.shots);
  const [picked, setPicked] = useState<ShareKind>(initial);
  const [busy, setBusy] = useState(false);
  // Two refs, because the two platforms capture differently: the native side
  // draws this wrapper View, the web side calls toDataURL on the Svg.
  const card = useRef<View>(null);
  const svg = useRef<Svg>(null);

  const kinds = availableShareKinds(shots?.length ?? 0);
  const kind = resolveShareKind(picked, kinds);

  const label = (k: ShareKind): string =>
    k === 'streak' ? t('shareStreak') : k === 'body' ? t('shareBody') : t('shareCompare');

  // Dart _share: guarded by _busy, and a failure is a toast rather than a
  // silent no-op, because the user has already tapped Share.
  const share = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const ok = await shareCardImage({
        view: card.current,
        svg: svg.current,
        kind,
        width: SHARE_CARD.width,
        height: SHARE_CARD.height,
      });
      if (!ok) {
        showToast({ title: t('shareFailed'), icon: 'warningCircle', iconWeight: 'fill', accent: 'warn' });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.bgRaised, paddingBottom: insets.bottom + 18 }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={styles.head}>
          <Text style={[styles.title, { color: c.text }]}>{t('share')}</Text>
          <SegToggle
            value={kind}
            onPick={(v) => setPicked(v as ShareKind)}
            options={kinds.map((k) => ({ key: k, label: label(k) }))}
          />
        </View>

        <ScrollView contentContainerStyle={styles.preview} showsVerticalScrollIndicator={false}>
          <View ref={card} collapsable={false}>
            <ShareCard kind={kind} svgRef={svg} />
          </View>
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('share')}
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={() => void share()}
          style={[styles.shareBtn, { backgroundColor: c.ember, opacity: busy ? 0.6 : 1 }]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={c.onEmber} />
          ) : (
            <>
              <Ph name="shareNetwork" size={16} color={c.onEmber} />
              <Text style={[styles.shareText, { color: c.onEmber }]}>{t('share')}</Text>
            </>
          )}
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontSize: 19, fontWeight: '800' },
  preview: { alignItems: 'center', paddingVertical: 18 },
  shareBtn: {
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
});
