import React, { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { type GymColors, themeFor } from './tokens';
import { useStore } from '../state/useStore';

const ThemeContext = createContext<GymColors>(themeFor('dark'));

export function ThemeProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const pref = useStore((s) => s.data?.settings.themePref ?? 'dark');
  const scheme = useColorScheme();
  const colors = themeFor(pref, scheme === 'dark');
  return <ThemeContext.Provider value={colors}>{children}</ThemeContext.Provider>;
}

export function useTheme(): GymColors {
  return useContext(ThemeContext);
}
