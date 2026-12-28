import React, { useEffect, useRef } from 'react';
import { Animated, Easing, type ViewStyle } from 'react-native';

/**
 * Staggered entrance, ported from lib/widgets/entrance.dart: fade in while
 * sliding up 22px, with a per-index delay of 40 + min(index,7) * 70 ms and an
 * easeOutCubic curve.
 */
export function Entrance({
  index = 0,
  children,
  style,
  duration = 420,
}: {
  index?: number;
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  duration?: number;
}): React.JSX.Element {
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const delay = 40 + Math.min(Math.max(index, 0), 7) * 70;
    const anim = Animated.timing(v, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [22, 0] });
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>
  );
}
