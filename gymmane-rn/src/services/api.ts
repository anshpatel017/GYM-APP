import { MemoryBlobStorage, type BlobStorage } from '../platform/blob';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  role: 'admin' | 'member';
  is_active: number;
  membership_plan: string | null;
  membership_expires_at: string | null;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export interface AuthMeResponse {
  user: AuthUser;
  membership: {
    is_active: boolean;
    plan: string | null;
    expires_at: string | null;
    is_expired: boolean;
    has_access: boolean;
    reason?: string;
  };
}

export interface CloudSyncPayload {
  profile?: Record<string, unknown> | null;
  settings?: Record<string, unknown> | null;
  sessions?: Array<Record<string, unknown>>;
  routines?: Array<Record<string, unknown>>;
  custom?: Array<Record<string, unknown>>;
  places?: Array<Record<string, unknown>>;
  bodyweight?: Array<Record<string, unknown>>;
  measures?: Array<Record<string, unknown>>;
  notes?: Array<Record<string, unknown>>;
}

export interface CloudPushResponse {
  ok: boolean;
  synced_at: string;
  counts: {
    core: number;
    workouts: number;
    progress: number;
  };
}

export type AuthGateStatus = 'loading' | 'unauthenticated' | 'authenticated' | 'locked';

export interface AuthStateSnapshot {
  status: AuthGateStatus;
  token: string | null;
  user: AuthUser | null;
  lockedReason: string | null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly isNetworkError: boolean;

  constructor(status: number, message: string, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

export function getApiBaseUrl(): string {
  const envUrl =
    typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_API_URL?.trim() : undefined;
  if (envUrl) return envUrl.replace(/\/+$/, '');

  const g = globalThis as { window?: unknown; document?: unknown };
  if (g.window !== undefined && g.document !== undefined) {
    return 'http://127.0.0.1:8787';
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native') as { Platform?: { OS?: string } };
    if (rn?.Platform?.OS === 'android') {
      return 'http://10.0.2.2:8787';
    }
  } catch {
    // Node / Jest environment
  }

  return 'http://127.0.0.1:8787';
}

let authStorage: BlobStorage = new MemoryBlobStorage();
let authState: AuthStateSnapshot = {
  status: 'unauthenticated',
  token: null,
  user: null,
  lockedReason: null,
};

const listeners = new Set<(state: AuthStateSnapshot) => void>();

function notifyAuth(): void {
  for (const listener of listeners) {
    listener(authState);
  }
}

export function setAuthStorage(storage: BlobStorage): void {
  authStorage = storage;
}

export function getAuthState(): AuthStateSnapshot {
  return authState;
}

export function subscribeAuthState(listener: (state: AuthStateSnapshot) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function persistAuth(session: AuthSession | null, lockedReason: string | null = null): Promise<void> {
  if (session == null && lockedReason == null) {
    await authStorage.save('');
    return;
  }
  await authStorage.save(JSON.stringify({ session, lockedReason }));
}

export async function loadAuthSession(): Promise<AuthStateSnapshot> {
  const raw = await authStorage.load();
  if (!raw) {
    authState = { status: 'unauthenticated', token: null, user: null, lockedReason: null };
    notifyAuth();
    return authState;
  }

  try {
    const parsed = JSON.parse(raw) as {
      session?: AuthSession | null;
      lockedReason?: string | null;
    };
    if (parsed.lockedReason) {
      authState = {
        status: 'locked',
        token: parsed.session?.token ?? null,
        user: parsed.session?.user ?? null,
        lockedReason: parsed.lockedReason,
      };
      notifyAuth();
      return authState;
    }
    if (parsed.session?.token && parsed.session?.user) {
      authState = {
        status: 'authenticated',
        token: parsed.session.token,
        user: parsed.session.user,
        lockedReason: null,
      };
      notifyAuth();
      return authState;
    }
  } catch {
    // Ignore corrupt auth blob
  }

  authState = { status: 'unauthenticated', token: null, user: null, lockedReason: null };
  notifyAuth();
  return authState;
}

export async function logoutAuth(): Promise<void> {
  authState = { status: 'unauthenticated', token: null, user: null, lockedReason: null };
  await persistAuth(null, null);
  notifyAuth();
}

async function request<T>(
  path: string,
  options: RequestInit & { skipAuthHandling?: boolean } = {},
): Promise<T> {
  const { skipAuthHandling = false, headers: customHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    ...(customHeaders as Record<string, string> | undefined),
  };

  if (rest.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (authState.token && !headers.Authorization) {
    headers.Authorization = `Bearer ${authState.token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...rest,
      headers,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    throw new ApiError(0, msg, true);
  }

  let data: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  const errorMessage =
    typeof data === 'object' &&
    data !== null &&
    'error' in data &&
    typeof (data as { error: unknown }).error === 'string'
      ? (data as { error: string }).error
      : `Request failed (${response.status})`;

  if (!skipAuthHandling) {
    if (response.status === 401) {
      await logoutAuth();
      throw new ApiError(401, errorMessage);
    }
    if (response.status === 403) {
      authState = {
        status: 'locked',
        token: null,
        user: authState.user,
        lockedReason: errorMessage,
      };
      await persistAuth(null, errorMessage);
      notifyAuth();
      throw new ApiError(403, errorMessage);
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, errorMessage);
  }

  return data as T;
}

export async function loginWithPhone(phone: string, password: string): Promise<AuthSession> {
  let result: AuthSession;
  try {
    result = await request<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
      skipAuthHandling: true,
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) {
      authState = {
        status: 'locked',
        token: null,
        user: null,
        lockedReason: err.message,
      };
      await persistAuth(null, err.message);
      notifyAuth();
    }
    throw err;
  }

  authState = {
    status: 'authenticated',
    token: result.token,
    user: result.user,
    lockedReason: null,
  };
  await persistAuth(result, null);
  notifyAuth();
  return result;
}

export async function fetchAuthMe(): Promise<AuthMeResponse> {
  const me = await request<AuthMeResponse>('/auth/me');
  const token = authState.token;
  if (token) {
    authState = {
      status: 'authenticated',
      token,
      user: me.user,
      lockedReason: null,
    };
    await persistAuth({ token, user: me.user }, null);
    notifyAuth();
  }
  return me;
}

export async function apiSyncPull(): Promise<CloudSyncPayload> {
  return request<CloudSyncPayload>('/sync/pull', { method: 'GET' });
}

export async function apiSyncPush(payload: CloudSyncPayload): Promise<CloudPushResponse> {
  return request<CloudPushResponse>('/sync/push', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
