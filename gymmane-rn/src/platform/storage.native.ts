/** Native blob storage over AsyncStorage. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlobStorage, STORE_KEY } from './blob';
export * from './blob';

export class NativeBlobStorage implements BlobStorage {
  constructor(private readonly key: string = STORE_KEY) {}
  async load(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(this.key);
    } catch {
      return null;
    }
  }
  async save(value: string): Promise<void> {
    try {
      await AsyncStorage.setItem(this.key, value);
    } catch {
      /* best-effort, matching the app */
    }
  }
}
