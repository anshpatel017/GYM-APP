import React from 'react';
import { store, useStore } from '../../state/useStore';
import { StartSheet } from './StartSheet';

/**
 * Dart calls showStartSheet(context, day:) from the nav bar, the hero and
 * the Progress day sheet, each as its own route. RN's sheets are components,
 * so one host at the shell renders it for whichever day the store asks for —
 * otherwise a sheet opened from inside another unmounts with its parent.
 */
export function StartSheetHost(): React.JSX.Element | null {
  const day = useStore((s) => s.startSheetDay);
  if (day === undefined) return null;
  return (
    <StartSheet
      day={day ?? undefined}
      onClose={() => store.getState().closeStartSheet()}
    />
  );
}
