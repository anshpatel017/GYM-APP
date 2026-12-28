import { Hono } from 'hono';
import { requireActiveMember, requireAuth } from '../middleware/auth';
import type { AppEnv, ProfilePayload, SyncPayload } from '../types';

const syncRoutes = new Hono<AppEnv>();

syncRoutes.use('*', requireAuth, requireActiveMember);

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function stripMediaFields(profile: ProfilePayload): Omit<ProfilePayload, 'photo' | 'banner'> {
  const { photo: _photo, banner: _banner, ...rest } = profile;
  return rest;
}

interface ProfileRow {
  user_id: string;
  sex: string | null;
  age: number | null;
  h: number | null;
  w: number | null;
  act: number | null;
  goal: number | null;
  handle: string | null;
  badge: string | null;
  since: string | null;
  updated_at: string | null;
}

interface SessionRow {
  id: string;
  d: string;
  dur: number;
  r: string | null;
  n: string | null;
  ex_json: string;
  updated_at: string;
}

interface RoutineRow {
  id: string;
  n: string;
  data_json: string;
  updated_at: string;
}

interface JsonDataRow {
  id: string;
  data_json: string;
  updated_at: string;
}

/**
 * Pull all synced data for the authenticated user across DB_CORE, DB_WORKOUTS, and DB_PROGRESS.
 */
syncRoutes.get('/pull', async (c) => {
  const userId = c.get('user').id;

  const [
    profileRow,
    settingsRow,
    sessionsRes,
    routinesRes,
    customRes,
    placesRes,
    bodyweightRes,
    measuresRes,
    notesRes,
  ] = await Promise.all([
    c.env.DB_CORE.prepare(
      `SELECT sex, age, h, w, act, goal, handle, badge, since, updated_at
       FROM profiles WHERE user_id = ? LIMIT 1`
    )
      .bind(userId)
      .first<Omit<ProfileRow, 'user_id'>>(),

    c.env.DB_CORE.prepare(
      `SELECT settings_json, updated_at FROM user_settings WHERE user_id = ? LIMIT 1`
    )
      .bind(userId)
      .first<{ settings_json: string; updated_at: string | null }>(),

    c.env.DB_WORKOUTS.prepare(
      `SELECT id, d, dur, r, n, ex_json, updated_at FROM sessions WHERE user_id = ? ORDER BY d DESC`
    )
      .bind(userId)
      .all<SessionRow>(),

    c.env.DB_WORKOUTS.prepare(
      `SELECT id, n, data_json, updated_at FROM routines WHERE user_id = ?`
    )
      .bind(userId)
      .all<RoutineRow>(),

    c.env.DB_WORKOUTS.prepare(
      `SELECT id, data_json, updated_at FROM custom_exercises WHERE user_id = ?`
    )
      .bind(userId)
      .all<JsonDataRow>(),

    c.env.DB_WORKOUTS.prepare(
      `SELECT id, data_json, updated_at FROM places WHERE user_id = ?`
    )
      .bind(userId)
      .all<JsonDataRow>(),

    c.env.DB_PROGRESS.prepare(
      `SELECT id, d, kg FROM bodyweight WHERE user_id = ? ORDER BY d DESC`
    )
      .bind(userId)
      .all<{ id: string; d: string; kg: number }>(),

    c.env.DB_PROGRESS.prepare(
      `SELECT id, d, k, v FROM measures WHERE user_id = ? ORDER BY d DESC`
    )
      .bind(userId)
      .all<{ id: string; d: string; k: string; v: number }>(),

    c.env.DB_PROGRESS.prepare(
      `SELECT id, x, d, k, t, c FROM notes WHERE user_id = ? ORDER BY d DESC`
    )
      .bind(userId)
      .all<{ id: string; x: string; d: string; k: number; t: string; c: string }>(),
  ]);

  const settings = settingsRow
    ? safeJsonParse<Record<string, unknown> | null>(settingsRow.settings_json, null)
    : null;

  const sessions = sessionsRes.results.map((row) => ({
    id: row.id,
    d: row.d,
    dur: row.dur,
    r: row.r,
    n: row.n,
    ex: safeJsonParse<unknown[]>(row.ex_json, []),
    updated_at: row.updated_at,
  }));

  const routines = routinesRes.results.map((row) => ({
    ...safeJsonParse<Record<string, unknown>>(row.data_json, {}),
    id: row.id,
    n: row.n,
    updated_at: row.updated_at,
  }));

  const custom = customRes.results.map((row) => ({
    ...safeJsonParse<Record<string, unknown>>(row.data_json, {}),
    id: row.id,
    updated_at: row.updated_at,
  }));

  const places = placesRes.results.map((row) => ({
    ...safeJsonParse<Record<string, unknown>>(row.data_json, {}),
    id: row.id,
    updated_at: row.updated_at,
  }));

  return c.json({
    profile: profileRow ?? null,
    settings,
    sessions,
    routines,
    custom,
    places,
    bodyweight: bodyweightRes.results,
    measures: measuresRes.results,
    notes: notesRes.results,
  });
});

/**
 * Push client data to D1 databases using db.batch() scoped strictly to the authenticated user_id.
 */
syncRoutes.post('/push', async (c) => {
  const userId = c.get('user').id;

  let payload: SyncPayload;
  try {
    payload = await c.req.json<SyncPayload>();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const now = new Date().toISOString();
  const coreStmts: D1PreparedStatement[] = [];
  const workoutStmts: D1PreparedStatement[] = [];
  const progressStmts: D1PreparedStatement[] = [];

  if (payload.profile && typeof payload.profile === 'object') {
    const p = stripMediaFields(payload.profile);
    coreStmts.push(
      c.env.DB_CORE.prepare(
        `INSERT INTO profiles (user_id, sex, age, h, w, act, goal, handle, badge, since, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           sex = excluded.sex,
           age = excluded.age,
           h = excluded.h,
           w = excluded.w,
           act = excluded.act,
           goal = excluded.goal,
           handle = excluded.handle,
           badge = excluded.badge,
           since = excluded.since,
           updated_at = excluded.updated_at`
      ).bind(
        userId,
        p.sex ?? null,
        p.age ?? null,
        p.h ?? null,
        p.w ?? null,
        p.act ?? null,
        p.goal ?? null,
        p.handle ?? null,
        p.badge ?? null,
        p.since ?? null,
        p.updated_at ?? now
      )
    );
  }

  if (payload.settings && typeof payload.settings === 'object') {
    coreStmts.push(
      c.env.DB_CORE.prepare(
        `INSERT INTO user_settings (user_id, settings_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           settings_json = excluded.settings_json,
           updated_at = excluded.updated_at`
      ).bind(userId, JSON.stringify(payload.settings), now)
    );
  }

  if (Array.isArray(payload.sessions)) {
    for (const s of payload.sessions) {
      if (!s?.id || !s?.d || typeof s.dur !== 'number') continue;
      const exJson =
        typeof s.ex_json === 'string' ? s.ex_json : JSON.stringify(Array.isArray(s.ex) ? s.ex : []);
      workoutStmts.push(
        c.env.DB_WORKOUTS.prepare(
          `INSERT INTO sessions (id, user_id, d, dur, r, n, ex_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             d = excluded.d,
             dur = excluded.dur,
             r = excluded.r,
             n = excluded.n,
             ex_json = excluded.ex_json,
             updated_at = excluded.updated_at
           WHERE sessions.user_id = excluded.user_id`
        ).bind(s.id, userId, s.d, s.dur, s.r ?? null, s.n ?? null, exJson, s.updated_at ?? now)
      );
    }
  }

  if (Array.isArray(payload.routines)) {
    for (const r of payload.routines) {
      if (!r?.id || !r?.n) continue;
      workoutStmts.push(
        c.env.DB_WORKOUTS.prepare(
          `INSERT INTO routines (id, user_id, n, data_json, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             n = excluded.n,
             data_json = excluded.data_json,
             updated_at = excluded.updated_at
           WHERE routines.user_id = excluded.user_id`
        ).bind(r.id, userId, r.n, JSON.stringify(r), r.updated_at ?? now)
      );
    }
  }

  if (Array.isArray(payload.custom)) {
    for (const item of payload.custom) {
      if (!item?.id) continue;
      workoutStmts.push(
        c.env.DB_WORKOUTS.prepare(
          `INSERT INTO custom_exercises (id, user_id, data_json, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             data_json = excluded.data_json,
             updated_at = excluded.updated_at
           WHERE custom_exercises.user_id = excluded.user_id`
        ).bind(item.id, userId, JSON.stringify(item), item.updated_at ?? now)
      );
    }
  }

  if (Array.isArray(payload.places)) {
    for (const place of payload.places) {
      if (!place?.id) continue;
      workoutStmts.push(
        c.env.DB_WORKOUTS.prepare(
          `INSERT INTO places (id, user_id, data_json, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             data_json = excluded.data_json,
             updated_at = excluded.updated_at
           WHERE places.user_id = excluded.user_id`
        ).bind(place.id, userId, JSON.stringify(place), place.updated_at ?? now)
      );
    }
  }

  if (Array.isArray(payload.bodyweight)) {
    for (const bw of payload.bodyweight) {
      if (!bw?.id || !bw?.d || typeof bw.kg !== 'number') continue;
      progressStmts.push(
        c.env.DB_PROGRESS.prepare(
          `INSERT INTO bodyweight (id, user_id, d, kg)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             d = excluded.d,
             kg = excluded.kg
           WHERE bodyweight.user_id = excluded.user_id`
        ).bind(bw.id, userId, bw.d, bw.kg)
      );
    }
  }

  if (Array.isArray(payload.measures)) {
    for (const m of payload.measures) {
      if (!m?.id || !m?.d || !m?.k || typeof m.v !== 'number') continue;
      progressStmts.push(
        c.env.DB_PROGRESS.prepare(
          `INSERT INTO measures (id, user_id, d, k, v)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             d = excluded.d,
             k = excluded.k,
             v = excluded.v
           WHERE measures.user_id = excluded.user_id`
        ).bind(m.id, userId, m.d, m.k, m.v)
      );
    }
  }

  if (Array.isArray(payload.notes)) {
    for (const note of payload.notes) {
      if (!note?.id || !note?.x || !note?.d || typeof note.k !== 'number') continue;
      progressStmts.push(
        c.env.DB_PROGRESS.prepare(
          `INSERT INTO notes (id, user_id, x, d, k, t, c)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             x = excluded.x,
             d = excluded.d,
             k = excluded.k,
             t = excluded.t,
             c = excluded.c
           WHERE notes.user_id = excluded.user_id`
        ).bind(note.id, userId, note.x, note.d, note.k, note.t ?? '', note.c ?? '')
      );
    }
  }

  const batchTasks: Promise<unknown>[] = [];
  if (coreStmts.length > 0) {
    batchTasks.push(c.env.DB_CORE.batch(coreStmts));
  }
  if (workoutStmts.length > 0) {
    batchTasks.push(c.env.DB_WORKOUTS.batch(workoutStmts));
  }
  if (progressStmts.length > 0) {
    batchTasks.push(c.env.DB_PROGRESS.batch(progressStmts));
  }

  if (batchTasks.length > 0) {
    await Promise.all(batchTasks);
  }

  return c.json({
    ok: true,
    synced_at: now,
    counts: {
      core: coreStmts.length,
      workouts: workoutStmts.length,
      progress: progressStmts.length,
    },
  });
});

export default syncRoutes;
