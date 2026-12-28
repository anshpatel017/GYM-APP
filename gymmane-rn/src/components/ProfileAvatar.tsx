import React from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';

/** Dart ProfileAvatar.defaultPhoto / kDefaultBanner. */
// Exported because the share card draws the same photo inside its own SVG,
// where it needs the asset rather than this component.
export const DEFAULT_PHOTO = require('../../assets/img/profile_default.jpg');
export const DEFAULT_BANNER = require('../../assets/img/banner_default.jpg');

/**
 * Dart stores the profile photo and banner as base64 on the profile itself
 * (`profile.photo` / `profile.banner`), not in the media store — which is why
 * they survive a backup without the ZIP carrying a file for them, and why
 * they are capped at 512x512 and 1600x900 before being encoded.
 *
 * React Native's Image takes that straight as a data URI. The MIME is jpeg
 * because that is what the picker saves after Dart's downscale.
 */
export function dataUri(base64: string): string {
  return `data:image/jpeg;base64,${base64}`;
}

/** The stored photo as an Image source, or the shipped default. */
export function photoSource(base64: string | undefined): ImageSourcePropType {
  return base64 != null && base64.length > 0
    ? { uri: dataUri(base64) }
    : (DEFAULT_PHOTO as ImageSourcePropType);
}

/** The stored banner as an Image source, or the shipped default. */
export function bannerSource(base64: string | undefined): ImageSourcePropType {
  return base64 != null && base64.length > 0
    ? { uri: dataUri(base64) }
    : (DEFAULT_BANNER as ImageSourcePropType);
}

/**
 * The round profile photo, ported from lib/widgets/profile_avatar.dart:
 * the stored photo if there is one, else the shipped default.
 */
export function ProfileAvatar({ size = 52 }: { size?: number }): React.JSX.Element {
  const c = useTheme();
  const photo = useStore((s) => s.data?.collections.profile.photo);
  return (
    <View
      style={[
        styles.wrap,
        { width: size, height: size, borderRadius: size / 2, borderColor: c.border },
      ]}
    >
      <Image source={photoSource(photo)} style={{ width: size, height: size }} resizeMode="cover" />
    </View>
  );
}

/** The wide header image behind the profile card. */
export function ProfileBanner({ height = 110 }: { height?: number }): React.JSX.Element {
  const banner = useStore((s) => s.data?.collections.profile.banner);
  return (
    <Image source={bannerSource(banner)} style={{ width: '100%', height }} resizeMode="cover" />
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
});
