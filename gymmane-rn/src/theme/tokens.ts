/**
 * Theme tokens ported from lib/theme/app_colors.dart (GymColors: dark / amoled /
 * light) and lib/theme/app_theme.dart (Nunito, text-scale clamp). Dart colors are
 * 0xAARRGGBB; they are resolved here to RN/CSS color strings.
 */
export type GymColorName =
  | 'pageBg' | 'bg' | 'bgRaised' | 'bgRaised2' | 'border' | 'navBg'
  | 'text' | 'textSecondary' | 'textTertiary'
  | 'ember' | 'emberDeep' | 'onEmber' | 'emberSoft' | 'emberShadow'
  | 'accent' | 'accentSoft' | 'brass' | 'sage' | 'sageSoft'
  | 'mutedFill' | 'heatEmpty' | 'info' | 'warn' | 'danger';

export type GymColors = Record<GymColorName, string>;

type Argb = Record<GymColorName, number>;

const DARK: Argb = {
  pageBg: 0xff0a0908, bg: 0xff0a0a0a, bgRaised: 0xff1c1c1c, bgRaised2: 0xff2b2b2b,
  border: 0xff3e3e3e, navBg: 0xd90a0a0a, text: 0xffffffff, textSecondary: 0xff9a9a9a,
  textTertiary: 0xff666666, ember: 0xffffffff, emberDeep: 0xffd0d0d0, onEmber: 0xff0a0a0a,
  emberSoft: 0x1affffff, emberShadow: 0x80000000, accent: 0xffd9a184, accentSoft: 0x29d9a184,
  brass: 0xffb98f72, sage: 0xff8fa377, sageSoft: 0x298fa377, mutedFill: 0xff2a2a2a,
  heatEmpty: 0xff242424, info: 0xff7fa8c9, warn: 0xffe0b15a, danger: 0xffe5674c,
};

const AMOLED: Argb = {
  ...DARK,
  pageBg: 0xff000000, bg: 0xff000000, bgRaised: 0xff111111, bgRaised2: 0xff1e1e1e,
  border: 0xff2e2e2e, navBg: 0xe6000000, onEmber: 0xff000000, mutedFill: 0xff1a1a1a,
  heatEmpty: 0xff161616,
};

const LIGHT: Argb = {
  pageBg: 0xfffffefd, bg: 0xfff7f4f0, bgRaised: 0xffffffff, bgRaised2: 0xffece8e3,
  border: 0xffe0dbd5, navBg: 0xf2fffefd, text: 0xff1a1713, textSecondary: 0xff5f574f,
  textTertiary: 0xff8a8179, ember: 0xff1a1713, emberDeep: 0xff000000, onEmber: 0xffffffff,
  emberSoft: 0x121a1713, emberShadow: 0x1f1a1713, accent: 0xff9e4e27, accentSoft: 0x1f9e4e27,
  brass: 0xff8a6b41, sage: 0xff3d7a52, sageSoft: 0x1f3d7a52, mutedFill: 0xffe9e4de,
  heatEmpty: 0xffe7e2dc, info: 0xff3268a0, warn: 0xff9a6a12, danger: 0xffc0392b,
};

/** 0xAARRGGBB → '#rrggbb' when opaque, else 'rgba(r,g,b,a)'. */
export function colorOf(argb: number): string {
  const a = (argb >>> 24) & 0xff;
  const r = (argb >>> 16) & 0xff;
  const g = (argb >>> 8) & 0xff;
  const b = argb & 0xff;
  if (a === 0xff) {
    const hex = (n: number): string => n.toString(16).padStart(2, '0');
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  }
  return `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))})`;
}

function resolve(argb: Argb): GymColors {
  const out = {} as GymColors;
  for (const key of Object.keys(argb) as GymColorName[]) out[key] = colorOf(argb[key]);
  return out;
}

export const palettes: { dark: GymColors; amoled: GymColors; light: GymColors } = {
  dark: resolve(DARK),
  amoled: resolve(AMOLED),
  light: resolve(LIGHT),
};

export type ThemeName = 'dark' | 'amoled' | 'light';

/** Mirrors the app: themePref ('system'|'dark'|'amoled'|'light') + system brightness. */
export function themeFor(pref: string, systemDark = false): GymColors {
  if (pref === 'light') return palettes.light;
  if (pref === 'amoled') return palettes.amoled;
  if (pref === 'system') return systemDark ? palettes.dark : palettes.light;
  return palettes.dark;
}

export const fonts = {
  family: 'Nunito',
  weights: { regular: '400', medium: '500', semiBold: '600', bold: '700', extraBold: '800', black: '900' },
} as const;

/** Dart GymManeApp.maxTextScale. */
export const MAX_TEXT_SCALE = 1.15;
