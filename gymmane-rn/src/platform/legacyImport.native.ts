import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import { FLUTTER_PREFS_FILE, parseLegacyDoc } from '../services/legacyPrefs';

/**
 * Android: look for the Flutter build's document in our own data directory.
 * documentDirectory is `<data>/files/`, and shared_prefs is its sibling.
 *
 * IMPORTANT: this only finds anything when the two builds share a package id.
 * The RN build currently installs as `com.gymmane.app.rn` so it can sit beside
 * the Flutter app, and Android sandboxes each app's data directory — so with
 * the ids apart, there is nothing here to read and this returns null. The code
 * stays because it is correct the moment the ids match again (an in-place
 * upgrade path), and because it is read-only it can never do harm either way.
 *
 * With separate ids, moving data across means Export backup (ZIP) from the
 * Flutter app and Import backup here.
 */
export async function readLegacyFlutterDoc(): Promise<Record<string, unknown> | null> {
  if (Platform.OS !== 'android') return null;
  try {
    const docs = FileSystem.documentDirectory;
    if (docs == null) return null;
    // .../files/  ->  .../shared_prefs/FlutterSharedPreferences.xml
    const base = docs.replace(/files\/?$/, '');
    const path = `${base}${FLUTTER_PREFS_FILE}`;
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) return null;
    const xml = await FileSystem.readAsStringAsync(path);
    return parseLegacyDoc(xml);
  } catch {
    return null;
  }
}
