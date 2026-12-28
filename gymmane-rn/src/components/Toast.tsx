import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { Ph, type PhName } from '../icons/Ph';
import { onToast, toastDuration, type ToastRequest } from '../state/toast';

export { showToast, toastDuration, type ToastRequest } from '../state/toast';

/**
 * The toast host. One at a time, newest wins — Dart queues, but a queue that
 * can only ever hold a stale message is worse than showing the latest.
 */
export function ToastHost(): React.JSX.Element | null {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastRequest | null>(null);
  const slide = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return onToast((r) => setToast(r));
  }, []);

  useEffect(() => {
    if (timer.current != null) clearTimeout(timer.current);
    if (toast == null) return;
    Animated.spring(slide, { toValue: 1, useNativeDriver: true, damping: 18, stiffness: 180 }).start();
    timer.current = setTimeout(() => {
      Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setToast(null);
      });
    }, toastDuration(toast));
    return () => {
      if (timer.current != null) clearTimeout(timer.current);
    };
  }, [toast, slide]);

  if (toast == null) return null;
  const tint = toast.accent == null ? c.accent : (c[toast.accent] ?? c.accent);

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          top: insets.top + 8,
          opacity: slide,
          transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
        },
      ]}
    >
      <Pressable
        accessibilityRole={toast.onPress == null ? 'text' : 'button'}
        accessibilityLabel={`${toast.title}${toast.subtitle == null ? '' : `. ${toast.subtitle}`}`}
        accessibilityLiveRegion="polite"
        onPress={() => {
          toast.onPress?.();
          setToast(null);
        }}
        style={styles.pill}
      >
        {toast.icon != null ? (
          <View style={[styles.iconDot, { backgroundColor: withAlpha(tint, 0.18) }]}>
            <Ph name={toast.icon as PhName} weight={toast.iconWeight ?? 'regular'} size={18} color={tint} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.title}>
            {toast.title}
          </Text>
          {toast.subtitle != null && toast.subtitle.length > 0 ? (
            <Text numberOfLines={3} style={styles.sub}>
              {toast.subtitle}
            </Text>
          ) : null}
        </View>
        {toast.action != null ? <Text style={[styles.action, { color: tint }]}>{toast.action}</Text> : null}
      </Pressable>
    </Animated.View>
  );
}

function withAlpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return hex;
  return `rgba(${parseInt(m[1] as string, 16)}, ${parseInt(m[2] as string, 16)}, ${parseInt(m[3] as string, 16)}, ${a})`;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 50 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    maxWidth: 360,
    minHeight: 53,
    borderRadius: 27,
    paddingLeft: 10,
    paddingRight: 16,
    paddingVertical: 9,
    backgroundColor: '#15151A',
  },
  iconDot: { width: 35, height: 35, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14, fontWeight: '800', color: '#FFFFFF', lineHeight: 15.4 },
  sub: { fontSize: 11.5, fontWeight: '600', color: 'rgba(255,255,255,0.6)', lineHeight: 13.8, marginTop: 3 },
  action: { fontSize: 13, fontWeight: '800' },
});
