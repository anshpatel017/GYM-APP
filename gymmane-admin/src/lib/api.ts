import type {
  CheckInResponse,
  CreateMemberPayload,
  LoginResponse,
  Member,
  MemberResponse,
  MembersResponse,
  StatusFilter,
  UpdateMemberPayload,
} from '../types';

const TOKEN_KEY = 'gymmane_admin_token';
const USER_KEY = 'gymmane_admin_user';

const rawApiUrl = (import.meta.env.VITE_API_URL as string | undefined) || 'http://127.0.0.1:8787';
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredAdmin(): Member | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Member;
    return parsed?.role === 'admin' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, user: Member): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface RequestOptions extends RequestInit {
  skipAuthRedirect?: boolean;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuthRedirect = false, headers: customHeaders, ...rest } = options;
  const token = getStoredToken();

  const headers = new Headers(customHeaders);
  if (!headers.has('Content-Type') && rest.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers,
  });

  let data: unknown = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  const errorMessage =
    typeof data === 'object' && data !== null && 'error' in data && typeof (data as { error: unknown }).error === 'string'
      ? (data as { error: string }).error
      : `Request failed (${response.status})`;

  if (response.status === 401 || response.status === 403) {
    clearAuthSession();
    if (!skipAuthRedirect && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new ApiError(response.status, errorMessage);
  }

  if (!response.ok) {
    throw new ApiError(response.status, errorMessage);
  }

  return data as T;
}

export async function loginAdmin(phone: string, password: string): Promise<LoginResponse> {
  const result = await apiFetch<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone, password }),
    skipAuthRedirect: true,
  });

  if (result.user?.role !== 'admin') {
    clearAuthSession();
    throw new ApiError(403, 'Admin access required');
  }

  saveAuthSession(result.token, result.user);
  return result;
}

export async function fetchMembers(params: {
  search?: string;
  status?: StatusFilter;
}): Promise<Member[]> {
  const query = new URLSearchParams();
  const trimmedSearch = params.search?.trim();
  if (trimmedSearch) {
    query.set('search', trimmedSearch);
  }
  if (params.status && params.status !== 'all') {
    query.set('status', params.status);
  }

  const qs = query.toString();
  const data = await apiFetch<MembersResponse>(`/admin/members${qs ? `?${qs}` : ''}`);
  return data.members;
}

export async function createMember(payload: CreateMemberPayload): Promise<Member> {
  const data = await apiFetch<MemberResponse>('/admin/members', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.member;
}

export async function updateMember(id: string, payload: UpdateMemberPayload): Promise<Member> {
  const data = await apiFetch<MemberResponse>(`/admin/members/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return data.member;
}

export async function checkInMember(id: string): Promise<CheckInResponse['attendance']> {
  const data = await apiFetch<CheckInResponse>(`/admin/members/${encodeURIComponent(id)}/checkin`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  return data.attendance;
}
