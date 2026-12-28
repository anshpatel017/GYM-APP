import React from 'react';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

/**
 * Port of GoalRing in lib/widgets/charts.dart: a 4px track with an accent arc
 * sweeping clockwise from 12 o'clock, rounded at the end. Drawn on a 40-unit
 * canvas and scaled, as Dart does, so the stroke keeps its proportion.
 */
export function GoalRing({ pct, size = 40 }: { pct: number; size?: number }): React.JSX.Element {
  const c = useTheme();
  const r = 16;
  const circumference = 2 * Math.PI * r;
  const swept = (Math.min(100, Math.max(0, pct)) / 100) * circumference;

  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Circle cx={20} cy={20} r={r} stroke={c.bgRaised2} strokeWidth={4} fill="none" />
      {swept > 0 ? (
        <Circle
          cx={20}
          cy={20}
          r={r}
          stroke={c.accent}
          strokeWidth={4}
          strokeLinecap="round"
          fill="none"
          // start at 12 o'clock, like Dart's -pi/2
          strokeDasharray={`${swept} ${circumference}`}
          transform="rotate(-90 20 20)"
        />
      ) : null}
    </Svg>
  );
}
