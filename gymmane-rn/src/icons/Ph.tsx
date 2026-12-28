import React from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { PH_TABLES, type PhWeight, type PhRegular, type PhFill, type PhBold } from './codepoints';

export const PH_FAMILY: Record<PhWeight, string> = {
  regular: 'PhosphorRegular',
  fill: 'PhosphorFill',
  bold: 'PhosphorBold',
};

export type PhName = PhRegular | PhFill | PhBold;

type Props = {
  name: PhName;
  /** Matches Flutter's PhosphorIconsRegular / …Fill / …Bold. */
  weight?: PhWeight;
  size: number;
  color: string;
  style?: TextStyle;
};

/**
 * One Phosphor glyph, drawn from the same icon font Flutter uses
 * (phosphoricons_flutter 1.1.1), subset to the icons GymMane references.
 *
 * Falls back to nothing (an empty box) rather than tofu if a name is missing
 * from the weight's table, which can only happen if codepoints.ts drifts.
 */
export function Ph({ name, weight = 'regular', size, color, style }: Props): React.JSX.Element | null {
  const table = PH_TABLES[weight] as Record<string, number | undefined>;
  const cp = table[name] ?? PH_TABLES.regular[name as PhRegular];
  if (cp == null) return null;
  return (
    <Text
      // `data-icon` opts this element out of the global Nunito override on web.
      // `dataSet` is react-native-web only, so it goes in through a cast.
      {...(webIconProps as TextProps)}
      allowFontScaling={false}
      selectable={false}
      style={[
        styles.base,
        { fontFamily: PH_FAMILY[weight], fontSize: size, lineHeight: size * 1.0, color, width: size, height: size },
        style,
      ]}
    >
      {String.fromCharCode(cp)}
    </Text>
  );
}

const webIconProps = { dataSet: { icon: '' } } as unknown as TextProps;

const styles = StyleSheet.create({
  base: { textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
});
