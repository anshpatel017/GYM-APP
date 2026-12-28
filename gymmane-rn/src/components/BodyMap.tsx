import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { bodySvg, muscleHitPaths } from '../catalog/bodySvg';
import { kMuscles } from '../catalog/muscles';
import { useTheme } from '../theme/ThemeProvider';
import { heatColor, idleMuscle, recoveryColor } from '../theme/heat';

/**
 * Front/back body map (react-native-svg), ported from lib/widgets/body_map.dart
 * + lib/catalog/body_svg.dart. Three modes, as in Flutter:
 *  - picker: tapping toggles a muscle; selected fills with `ember`, the rest idle
 *  - heat:   `heat[muscle]` 0..1 shades through the heat ramp for the active tone
 *  - recovery: `recovery[muscle]` 0..1 shades danger → warn → fresh
 */
export function BodyMap({
  selected,
  onToggle,
  heat,
  recovery,
  tone = 'ember',
}: {
  selected: ReadonlySet<string>;
  onToggle: (muscle: string) => void;
  /** muscle id → intensity 0..1 (heat ramp shading) */
  heat?: Readonly<Record<string, number>>;
  /** muscle id → recovery 0..1 (danger → warn → fresh) */
  recovery?: Readonly<Record<string, number>>;
  tone?: string;
}): React.JSX.Element {
  const c = useTheme();
  const idle = idleMuscle(c);

  const fillFor = (id: string): string => {
    if (recovery != null) return recoveryColor(c, recovery[id] ?? 1);
    if (heat != null) return heatColor(c, heat[id] ?? 0, tone);
    return selected.has(id) ? c.ember : idle;
  };
  const ratio = bodySvg.viewH / bodySvg.viewW;

  return (
    <View style={styles.wrap}>
      <View style={{ width: '100%', aspectRatio: 1 / ratio }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${bodySvg.viewW} ${bodySvg.viewH}`}>
          <BodyPaths fillFor={fillFor} baseFill={c.bgRaised} onToggle={onToggle} />
        </Svg>
      </View>
    </View>
  );
}

/** The body's own viewBox, for a caller placing BodyPaths in its own Svg. */
export const BODY_VIEW = { width: bodySvg.viewW, height: bodySvg.viewH };

/**
 * The body art as a group rather than a whole Svg, so it can be drawn inside
 * someone else's Svg — which is what the share card needs, since a card that
 * is one Svg tree is a card react-native-svg can rasterise with toDataURL.
 *
 * `onToggle` is optional: the card is not tappable, and leaving the hit paths
 * out of it keeps 14 invisible shapes out of the exported PNG.
 */
export function BodyPaths({
  fillFor,
  baseFill,
  onToggle,
}: {
  fillFor: (id: string) => string;
  baseFill: string;
  onToggle?: (muscle: string) => void;
}): React.JSX.Element {
  return (
    <G>
      {bodySvg.base.map((d, i) => (
        <Path key={`base${i}`} d={d} fill={baseFill} />
      ))}

      {kMuscles.map((m) =>
        (bodySvg.fills[m.id] ?? []).map((d, i) => (
          <Path key={`fill-${m.id}-${i}`} d={d} fill={fillFor(m.id)} />
        )),
      )}

      {onToggle == null
        ? null
        : kMuscles.map((m) =>
            muscleHitPaths(m.id).map((d, i) => (
              <Path
                key={`hit-${m.id}-${i}`}
                d={d}
                fill="transparent"
                onPress={() => onToggle(m.id)}
              />
            )),
          )}
    </G>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center' },
});
