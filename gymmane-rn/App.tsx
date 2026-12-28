import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { store } from './src/state/useStore';
import { pickStorage } from './src/platform/pickStorage';
import { initMediaStore } from './src/platform/mediaStore';
import { initAlarmStore } from './src/platform/alarmStore';
import { loadFonts } from './src/theme/fonts';
import { ThemeProvider } from './src/theme/ThemeProvider';
import { AppShell } from './src/components/AppShell';

/**
 * App root. Loads the Nunito font + the persisted blob into the store, then
 * renders the shell. (On web Nunito is applied via @font-face; full per-weight
 * mapping on native devices is a follow-up — see docs.)
 */
export default function App(): React.JSX.Element | null {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    // Dart main(): MediaStore.init() before the first frame, so photos can be
    // resolved as soon as a screen asks for one.
    Promise.all([
      loadFonts(),
      initMediaStore(),
      initAlarmStore(),
      store.getState().init(pickStorage()),
    ]).finally(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <StatusBar style="auto" />
        <AppShell />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
