/**
 * Native: expo-asset resolves the packaged file, then expo-file-system reads
 * it. The asset is downloaded once (a no-op for files already in the bundle).
 */
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system';

export type ArtModule = number;

export async function loadArtText(mod: ArtModule): Promise<string | null> {
  try {
    const asset = Asset.fromModule(mod);
    if (!asset.downloaded) await asset.downloadAsync();
    const uri = asset.localUri ?? asset.uri;
    if (uri == null) return null;
    return await FileSystem.readAsStringAsync(uri);
  } catch {
    return null;
  }
}
