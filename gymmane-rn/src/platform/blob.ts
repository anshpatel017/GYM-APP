/**
 * Platform-neutral blob storage contract. This file has NO `.web`/`.native`
 * variant, so importing it never triggers Metro's platform resolution — unlike
 * `./storage`, which from inside `storage.web.ts` / `storage.native.ts` resolves
 * back to the importing file itself. The shared STORE_KEY + interface therefore
 * live here and are imported by every adapter.
 *
 * GymMane persists its whole state as one JSON string (SharedPreferences key
 * `gymmane_v1` in Flutter). The store depends only on this interface; platform
 * adapters live in sibling files and are chosen at app start.
 */
export const STORE_KEY = 'gymmane_v1';
export const AUTH_KEY = 'gymmane_auth_v1';

export interface BlobStorage {
  load(): Promise<string | null>;
  save(value: string): Promise<void>;
}

/** In-memory storage for tests and previews. */
export class MemoryBlobStorage implements BlobStorage {
  constructor(private value: string | null = null) {}
  load(): Promise<string | null> {
    return Promise.resolve(this.value);
  }
  save(value: string): Promise<void> {
    this.value = value;
    return Promise.resolve();
  }
  /** Test helper: the raw stored string. */
  peek(): string | null {
    return this.value;
  }
}
