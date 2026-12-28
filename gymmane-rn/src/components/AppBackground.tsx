import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Rect } from 'react-native-svg';
import { useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';

/**
 * The app's background pattern, ported from lib/widgets/app_background.dart.
 * Dots: r=1.1 at 50% alpha; grid: 1px lines at 35% alpha — both in the border
 * colour on a 26px lattice. The 'photo' pattern is native-only (file-backed).
 */
const GAP = 26;

export function AppBackground(): React.JSX.Element | null {
  const pattern = useStore((s) => s.data?.settings.bgPattern ?? 'dots');
  const c = useTheme();
  if (pattern !== 'dots' && pattern !== 'grid') return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="gm-bg" width={GAP} height={GAP} patternUnits="userSpaceOnUse">
            {pattern === 'dots' ? (
              <Circle cx={GAP / 2} cy={GAP / 2} r={1.1} fill={c.border} fillOpacity={0.5} />
            ) : (
              <>
                <Line x1={0} y1={0} x2={0} y2={GAP} stroke={c.border} strokeOpacity={0.35} strokeWidth={1} />
                <Line x1={0} y1={0} x2={GAP} y2={0} stroke={c.border} strokeOpacity={0.35} strokeWidth={1} />
              </>
            )}
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#gm-bg)" />
      </Svg>
    </View>
  );
}
