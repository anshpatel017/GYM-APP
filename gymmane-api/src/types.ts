export type UserRole = 'admin' | 'member';

export interface Env {
  DB_CORE: D1Database;
  DB_WORKOUTS: D1Database;
  DB_PROGRESS: D1Database;
  JWT_SECRET: string;
}

export interface UserRow {
  id: string;
  phone: string;
  password_hash: string;
  name: string;
  role: UserRole;
  is_active: number;
  membership_plan: string | null;
  membership_expires_at: string | null;
  created_at: string;
}

export type PublicUser = Omit<UserRow, 'password_hash'>;

export interface JWTPayload {
  sub: string;
  role: UserRole;
  phone: string;
  iat: number;
  exp: number;
  [key: string]: unknown;
}

export interface AppVariables {
  user: PublicUser;
  jwtPayload: JWTPayload;
}

export type AppEnv = {
  Bindings: Env;
  Variables: AppVariables;
};

export interface ProfilePayload {
  sex?: string | null;
  age?: number | null;
  h?: number | null;
  w?: number | null;
  act?: number | null;
  goal?: number | null;
  handle?: string | null;
  badge?: string | null;
  since?: string | null;
  updated_at?: string | null;
  // Stripped on push as a safety guard
  photo?: unknown;
  banner?: unknown;
  [key: string]: unknown;
}

export interface SessionPayload {
  id: string;
  d: string;
  dur: number;
  r?: string | null;
  n?: string | null;
  ex?: unknown[];
  ex_json?: string;
  updated_at?: string;
}

export interface RoutinePayload {
  id: string;
  n: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface CustomExercisePayload {
  id: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface PlacePayload {
  id: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface BodyweightPayload {
  id: string;
  d: string;
  kg: number;
}

export interface MeasurePayload {
  id: string;
  d: string;
  k: string;
  v: number;
}

export interface NotePayload {
  id: string;
  x: string;
  d: string;
  k: number;
  t: string;
  c: string;
}

export interface SyncPayload {
  profile?: ProfilePayload | null;
  settings?: Record<string, unknown> | null;
  sessions?: SessionPayload[];
  routines?: RoutinePayload[];
  custom?: CustomExercisePayload[];
  places?: PlacePayload[];
  bodyweight?: BodyweightPayload[];
  measures?: MeasurePayload[];
  notes?: NotePayload[];
}
