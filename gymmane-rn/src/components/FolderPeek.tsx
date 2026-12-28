import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { folderHue, kFolderHues } from '../state/routineLogic';
import { Ph, type PhName } from '../icons/Ph';

/** Dart _Fan's three slots: rotation, horizontal nudge and vertical offset. */
const TURNS = [-0.12, 0.09, -0.02];
const DX = [-0.2, 0.2, 0];
const DY = [10, 7, 0];

function lerpToBlack(hex: string, t: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return hex;
  const ch = [1, 2, 3].map((i) => Math.round(parseInt(m[i] as string, 16) * (1 - t)));
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Port of _Fan in lib/widgets/home_folder.dart: up to three cards splayed out
 * inside a folder, the last one sitting square on top.
 */
function Fan({
  children,
  width,
  height,
  boxWidth,
}: {
  children: React.ReactNode[];
  width: number;
  height: number;
  boxWidth: number;
}): React.JSX.Element {
  const n = Math.min(children.length, 3);
  const order = n === 3 ? [0, 1, 2] : n === 2 ? [0, 1] : [2];
  return (
    <View style={{ height: height + 12 }}>
      {Array.from({ length: n }, (_, k) => {
        const slot = order[k] as number;
        return (
          <View
            key={k}
            style={{
              position: 'absolute',
              left: (boxWidth - width) / 2 + (DX[slot] as number) * boxWidth,
              top: DY[slot] as number,
              width,
              height,
              transform: [{ rotate: `${((TURNS[slot] as number) * 180) / Math.PI}deg` }],
            }}
          >
            {children[k]}
          </View>
        );
      })}
    </View>
  );
}

/** Dart RoutinesPeek: a fan of cards tinted with your routines' own colours. */
export function RoutinesPeek({ boxWidth = 96 }: { boxWidth?: number }): React.JSX.Element {
  const data = useStore((s) => s.data);
  const c = useTheme();
  const routines = data?.collections.routines.slice(0, 3) ?? [];
  const hues = routines.length > 0 ? routines.map(folderHue) : kFolderHues.slice(0, 3);
  const dark = c.bg.toLowerCase() < '#808080';
  return (
    <Fan width={52} height={40} boxWidth={boxWidth}>
      {[...hues].reverse().map((hue, i) => (
        <View key={i} style={[styles.sheet, { backgroundColor: lerpToBlack(hue, dark ? 0.12 : 0) }]}>
          <View style={[styles.rule, { backgroundColor: lerpToBlack(hue, 0.45), width: '70%' }]} />
          <View style={[styles.rule, { backgroundColor: lerpToBlack(hue, 0.45), width: '45%' }]} />
        </View>
      ))}
    </Fan>
  );
}

/** Dart ToolsPeek: three tool glyphs fanned out. */
export function ToolsPeek({ boxWidth = 96 }: { boxWidth?: number }): React.JSX.Element {
  const c = useTheme();
  const items: Array<[PhName, string]> = [
    ['fire', c.accent],
    ['circlesThree', c.brass],
    ['barbell', c.text],
  ];
  return (
    <Fan width={40} height={40} boxWidth={boxWidth}>
      {items.map(([icon, tint], i) => (
        <View key={i} style={[styles.tool, { backgroundColor: c.bgRaised2 }]}>
          <Ph name={icon} weight="bold" size={18} color={tint} />
        </View>
      ))}
    </Fan>
  );
}

/** Dart NotesPeek: three coloured paper slips. */
export function NotesPeek({ boxWidth = 96 }: { boxWidth?: number }): React.JSX.Element {
  const paper = ['#F2D680', '#F3C7B1', '#A8C99E'];
  return (
    <Fan width={46} height={40} boxWidth={boxWidth}>
      {paper.map((hue, i) => (
        <View key={i} style={[styles.sheet, { backgroundColor: hue }]}>
          <View style={[styles.rule, { backgroundColor: lerpToBlack(hue, 0.45), width: '65%' }]} />
          <View style={[styles.rule, { backgroundColor: lerpToBlack(hue, 0.45), width: '40%' }]} />
        </View>
      ))}
    </Fan>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, borderRadius: 9, paddingTop: 9, paddingLeft: 9, paddingRight: 12, gap: 4 },
  rule: { height: 3, borderRadius: 2, opacity: 0.55 },
  tool: { flex: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
