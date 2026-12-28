import {
  ApiError,
  apiSyncPull,
  apiSyncPush,
  getAuthState,
  type CloudSyncPayload,
} from './api';
import { saveSettings } from '../persistence/settings';
import { setOnPersistHook, store } from '../state/store';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface SyncStateSnapshot {
  status: SyncStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
}

const PUSH_DEBOUNCE_MS = 3000;

let syncState: SyncStateSnapshot = {
  status: 'idle',
  lastSyncedAt: null,
  lastError: null,
};

let pushTimer: ReturnType<typeof setTimeout> | null = null;
const syncListeners = new Set<(state: SyncStateSnapshot) => void>();

function setSyncState(patch: Partial<SyncStateSnapshot>): void {
  syncState = { ...syncState, ...patch };
  for (const listener of syncListeners) {
    listener(syncState);
  }
}

export function getSyncState(): SyncStateSnapshot {
  return syncState;
}

export function subscribeSyncState(listener: (state: SyncStateSnapshot) => void): () => void {
  syncListeners.add(listener);
  return () => {
    syncListeners.delete(listener);
  };
}

/**
 * Build a cloud-safe payload from the Zustand store.
 * Strict local-only rules:
 * - Never includes shots, moments, live, or custom alarm files.
 * - Strips profile.photo and profile.banner (inline base64) before upload.
 */
export function buildCloudPushPayload(): CloudSyncPayload | null {
  const data = store.getState().data;
  if (data == null) return null;

  const { profile, sessions, routines, custom, places, bodyweight, measures, notes } =
    data.collections;

  const profileJson = profile.toJson() as Record<string, unknown>;
  delete profileJson.photo;
  delete profileJson.banner;

  const settingsJson = saveSettings({}, data.settings) as Record<string, unknown>;

  return {
    profile: profileJson,
    settings: settingsJson,
    sessions: sessions.map((s) => s.toJson() as Record<string, unknown>),
    routines: routines.map((r) => r.toJson() as Record<string, unknown>),
    custom: custom.map((c) => c.toJson() as Record<string, unknown>),
    places: places.map((p) => p.toJson() as Record<string, unknown>),
    bodyweight: bodyweight.map((b) => b.toJson() as Record<string, unknown>),
    measures: measures.map((m) => m.toJson() as Record<string, unknown>),
    notes: notes.map((n) => n.toJson() as Record<string, unknown>),
  };
}

export async function pullFromCloud(): Promise<boolean> {
  const auth = getAuthState();
  if (auth.status !== 'authenticated' || !auth.token) {
    return false;
  }

  setSyncState({ status: 'syncing', lastError: null });
  try {
    const payload = await apiSyncPull();
    store.getState().applyCloudSync(payload, auth.user?.name);
    setSyncState({
      status: 'synced',
      lastSyncedAt: new Date().toISOString(),
      lastError: null,
    });
    return true;
  } catch (err) {
    if (err instanceof ApiError && err.isNetworkError) {
      setSyncState({ status: 'offline', lastError: null });
      return false;
    }
    setSyncState({
      status: 'error',
      lastError: err instanceof Error ? err.message : 'Sync pull failed',
    });
    return false;
  }
}

export async function pushToCloud(): Promise<boolean> {
  const auth = getAuthState();
  if (auth.status !== 'authenticated' || !auth.token) {
    return false;
  }

  const payload = buildCloudPushPayload();
  if (payload == null) return false;

  setSyncState({ status: 'syncing', lastError: null });
  try {
    const res = await apiSyncPush(payload);
    setSyncState({
      status: 'synced',
      lastSyncedAt: res.synced_at || new Date().toISOString(),
      lastError: null,
    });
    return true;
  } catch (err) {
    if (err instanceof ApiError && err.isNetworkError) {
      // Fail silently during background sync so offline workout logging is unaffected
      setSyncState({ status: 'offline', lastError: null });
      return false;
    }
    setSyncState({
      status: 'error',
      lastError: err instanceof Error ? err.message : 'Sync push failed',
    });
    return false;
  }
}

export function scheduleCloudPush(): void {
  const auth = getAuthState();
  if (auth.status !== 'authenticated' || !auth.token) return;

  if (pushTimer != null) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void pushToCloud();
  }, PUSH_DEBOUNCE_MS);
}

export function cancelScheduledCloudPush(): void {
  if (pushTimer != null) {
    clearTimeout(pushTimer);
    pushTimer = null;
  }
}

// Automatically schedule a debounced cloud push after local saves when logged in.
setOnPersistHook(() => {
  scheduleCloudPush();
});
