/** React binding for i18n: re-renders when the active language changes. */
import { isRtl } from './i18n';
import { useCallback } from 'react';
import { useStore } from '../state/useStore';
import { translate } from './i18n';

export type TFunction = (key: string, args?: Record<string, string | number>) => string;

export function useT(): TFunction {
  const lang = useStore((s) => s.data?.settings.language ?? 'en');
  return useCallback<TFunction>((key, args) => translate(lang, key, args), [lang]);
}

/** The active language code (for localized catalog lookups, etc.). */
export function useLocale(): string {
  return useStore((s) => s.data?.settings.language ?? 'en');
}

/** True when the active language reads right-to-left (ar / fa). */
export function useRtl(): boolean {
  return isRtl(useLocale());
}
