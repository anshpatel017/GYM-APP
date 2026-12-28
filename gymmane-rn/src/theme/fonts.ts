/**
 * Nunito font loading. On web we inject @font-face rules (one per weight) under a
 * single "Nunito" family and let react-native-web's DOM text inherit it, so the
 * existing fontWeight values pick the right face with no per-screen changes.
 * On native, expo-font loads the faces (full per-weight mapping there is pending).
 */
import { Platform } from 'react-native';
import * as Font from 'expo-font';

// Metro bundles these; on web each require resolves to a served URL.
const FACES: Array<[number, number]> = [
  [400, require('../../assets/fonts/Nunito-Regular.ttf')],
  [500, require('../../assets/fonts/Nunito-Medium.ttf')],
  [600, require('../../assets/fonts/Nunito-SemiBold.ttf')],
  [700, require('../../assets/fonts/Nunito-Bold.ttf')],
  [800, require('../../assets/fonts/Nunito-ExtraBold.ttf')],
  [900, require('../../assets/fonts/Nunito-Black.ttf')],
];

// Phosphor icon faces, subset to the glyphs GymMane uses (see tools/subset_phosphor.py).
const ICON_FACES: Array<[string, number]> = [
  ['PhosphorRegular', require('../../assets/fonts/Phosphor.ttf')],
  ['PhosphorFill', require('../../assets/fonts/Phosphor-Fill.ttf')],
  ['PhosphorBold', require('../../assets/fonts/Phosphor-Bold.ttf')],
];

function urlFor(mod: number): string | null {
  // react-native-web/Metro: an asset require is either a URL string or a module
  // object carrying `uri`/`default`. Normalise to a URL string.
  const m = mod as unknown as string | { uri?: string; default?: string | { uri?: string } };
  if (typeof m === 'string') return m;
  if (m && typeof m === 'object') {
    if (typeof m.uri === 'string') return m.uri;
    if (typeof m.default === 'string') return m.default;
    if (m.default && typeof m.default === 'object' && typeof m.default.uri === 'string') return m.default.uri;
  }
  return null;
}

export async function loadFonts(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof document === 'undefined' || document.getElementById('nunito-faces')) return;
      const rules: string[] = [];
      for (const [weight, mod] of FACES) {
        const url = urlFor(mod);
        if (url == null) continue;
        rules.push(
          `@font-face{font-family:'Nunito';font-style:normal;font-weight:${weight};font-display:swap;src:url(${url}) format('truetype');}`,
        );
      }
      for (const [family, mod] of ICON_FACES) {
        const url = urlFor(mod);
        if (url == null) continue;
        rules.push(
          `@font-face{font-family:'${family}';font-style:normal;font-weight:400;font-display:block;src:url(${url}) format('truetype');}`,
        );
      }
      if (rules.length === 0) return;
      // react-native-web sets an explicit font-family on each text element, so a
      // plain inherited rule won't reach them — override with a scoped universal
      // rule. Monospace code blocks opt out via their own data flag below.
      rules.push(
        `html,body{font-family:'Nunito',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;}`,
      );
      rules.push(
        `#root *:not([data-mono]):not([data-icon]){font-family:'Nunito',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif !important;}`,
      );
      const style = document.createElement('style');
      style.id = 'nunito-faces';
      style.textContent = rules.join('\n');
      document.head.appendChild(style);
      return;
    }
    // Native: register the faces (explicit per-weight families; applying them to
    // every Text is a follow-up — see docs).
    await Font.loadAsync({
      Nunito: FACES[0]![1],
      'Nunito-Bold': FACES[3]![1],
      'Nunito-ExtraBold': FACES[4]![1],
      PhosphorRegular: ICON_FACES[0]![1],
      PhosphorFill: ICON_FACES[1]![1],
      PhosphorBold: ICON_FACES[2]![1],
    });
  } catch {
    /* fall back to the system font */
  }
}
