/** Choose the right BlobStorage for the current platform. */
import { Platform } from 'react-native';
import type { BlobStorage } from './storage';
import { WebBlobStorage } from './storage.web';
import { NativeBlobStorage } from './storage.native';

export function pickStorage(key?: string): BlobStorage {
  return Platform.OS === 'web' ? new WebBlobStorage(key) : new NativeBlobStorage(key);
}
