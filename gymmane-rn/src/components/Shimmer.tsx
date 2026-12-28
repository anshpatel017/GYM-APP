import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { lerpColor } from '../theme/heat';

/**
 * Shimmer placeholder, ported from lib/widgets/shimmer.dart: a 1300ms
 * easeInOutSine sweep of [base, shine, base] at stops 0.2/0.5/0.8, where
 * base = bgRaised2 and shine = lerp(bgRaised2, text, 0.07).
 */
export function Shimmer({
  width = '100%',
  height = 16,
  radius = 8,
  style,
}: {
  width?: number | string;
  height?: number;
  radius?: number;
  style?: ViewStyle | ViewStyle[];
}): React.JSX.Element {
  const c = useTheme();
  const base = c.bgRaised2;
  const shine = lerpColor(c.bgRaised2, c.text, 0.07);
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(t, {
        toValue: 1,
        duration: 1300,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);

  // Dart: x = -1.6 + 3.2 * eased  → sweep the gradient across the box.
  // The sweep has to be in pixels, not a percentage: react-native-web takes
  // a '%' translate but native Android throws
  // "Value for translateX cannot be cast from String to double", so measure
  // the box instead — `width` may be '100%' and tell us nothing.
  const [boxWidth, setBoxWidth] = useState(0);
  const translate = t.interpolate({
    inputRange: [0, 1],
    outputRange: [-0.8 * boxWidth, 0.8 * boxWidth],
  });

  return (
    <View
      onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}
      style={[{ width, height, borderRadius: radius, overflow: 'hidden', backgroundColor: base }, style] as ViewStyle[]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: translate }] }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="gm-shimmer" x1="0" y1="0" x2="1" y2="0.2">
              <Stop offset="0.2" stopColor={base} />
              <Stop offset="0.5" stopColor={shine} />
              <Stop offset="0.8" stopColor={base} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#gm-shimmer)" />
        </Svg>
      </Animated.View>
    </View>
  );
}
