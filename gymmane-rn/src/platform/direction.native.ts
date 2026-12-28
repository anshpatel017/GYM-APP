import { I18nManager } from 'react-native';

/**
 * Native: RN lays out RTL through I18nManager. forceRTL only takes effect on
 * the next launch, so a language change flips on restart — the same caveat
 * Flutter avoids by rebuilding with a new Directionality. Calling it is still
 * right: it makes the app come back up mirrored.
 */
export function applyDirection(rtl: boolean): void {
  try {
    I18nManager.allowRTL(true);
    if (I18nManager.isRTL !== rtl) I18nManager.forceRTL(rtl);
  } catch {
    /* some runtimes have no native module here */
  }
}
