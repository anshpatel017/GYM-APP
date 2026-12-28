import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { type IconPath } from './paths';

export { Ic, backChevron, type IconPath } from './paths';

/** Port of SvgPathIcon: scales a 24-unit viewBox to `size`. */
export function SvgPathIcon({
  paths,
  size,
  color,
  viewBox = 24,
}: {
  paths: readonly IconPath[];
  size: number;
  color: string;
  viewBox?: number;
}): React.JSX.Element {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${viewBox} ${viewBox}`}>
      {paths.map((p, i) =>
        p.fill === true ? (
          <Path key={i} d={p.d} fill={color} />
        ) : (
          <Path
            key={i}
            d={p.d}
            fill="none"
            stroke={color}
            strokeWidth={p.strokeWidth ?? 2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ),
      )}
    </Svg>
  );
}
