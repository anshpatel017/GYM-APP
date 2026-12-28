import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';

/** A themed stub for routes whose feature screens are not built yet. */
export function PlaceholderScreen({ title, route }: { title: string; route: string }): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 40 }]}>
      <Text style={[styles.title, { color: c.text }]}>{title}</Text>
      <Text style={[styles.sub, { color: c.textTertiary }]}>Route “{route}” — screen coming soon.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', paddingHorizontal: 24 },
  title: { fontSize: 24, fontWeight: '800' },
  sub: { fontSize: 13, marginTop: 8 },
});
