import { Hono } from 'hono';
import { requireAdmin, requireAuth, USER_PUBLIC_COLUMNS } from '../middleware/auth';
import type { AppEnv, PublicUser } from '../types';
import { generateId, hashPassword } from '../utils/crypto';

const adminRoutes = new Hono<AppEnv>();

adminRoutes.use('*', requireAuth, requireAdmin);

/**
 * List all members with optional ?search= and ?status=active|inactive filters.
 */
adminRoutes.get('/members', async (c) => {
  const search = c.req.query('search')?.trim();
  const status = c.req.query('status')?.trim();

  const conditions: string[] = [`role = 'member'`];
  const params: (string | number)[] = [];

  if (status === 'active') {
    conditions.push('is_active = 1');
  } else if (status === 'inactive') {
    conditions.push('is_active = 0');
  } else if (status) {
    return c.json({ error: 'Invalid status filter. Use active or inactive.' }, 400);
  }

  if (search) {
    conditions.push('(name LIKE ? OR phone LIKE ?)');
    const pattern = `%${search}%`;
    params.push(pattern, pattern);
  }

  const sql = `SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC`;
  const result = await c.env.DB_CORE.prepare(sql)
    .bind(...params)
    .all<PublicUser>();

  return c.json({ members: result.results });
});

/**
 * Create a new gym member.
 */
adminRoutes.post('/members', async (c) => {
  let body: {
    name?: string;
    phone?: string;
    password?: string;
    membership_plan?: string | null;
    membership_expires_at?: string | null;
  };

  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const name = body.name?.trim();
  const phone = body.phone?.trim();
  const password = body.password;
  const membershipPlan = body.membership_plan ?? null;
  const membershipExpiresAt = body.membership_expires_at ?? null;

  if (!name || !phone || !password) {
    return c.json({ error: 'name, phone, and password are required' }, 400);
  }
  if (password.length < 6) {
    return c.json({ error: 'Password must be at least 6 characters' }, 400);
  }

  const id = generateId();
  const passwordHash = await hashPassword(password);
  const createdAt = new Date().toISOString();

  try {
    await c.env.DB_CORE.prepare(
      `INSERT INTO users (id, phone, password_hash, name, role, is_active, membership_plan, membership_expires_at, created_at)
       VALUES (?, ?, ?, ?, 'member', 1, ?, ?, ?)`
    )
      .bind(id, phone, passwordHash, name, membershipPlan, membershipExpiresAt, createdAt)
      .run();
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('UNIQUE')) {
      return c.json({ error: 'Phone number is already registered' }, 409);
    }
    throw err;
  }

  const member: PublicUser = {
    id,
    phone,
    name,
    role: 'member',
    is_active: 1,
    membership_plan: membershipPlan,
    membership_expires_at: membershipExpiresAt,
    created_at: createdAt,
  };

  return c.json({ member }, 201);
});

/**
 * Update member details, toggle is_active, extend membership_expires_at, or reset password.
 */
adminRoutes.patch('/members/:id', async (c) => {
  const id = c.req.param('id');

  const existing = await c.env.DB_CORE.prepare(
    `SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ? AND role = 'member' LIMIT 1`
  )
    .bind(id)
    .first<PublicUser>();

  if (!existing) {
    return c.json({ error: 'Member not found' }, 404);
  }

  let body: {
    name?: string;
    phone?: string;
    password?: string;
    is_active?: number | boolean;
    membership_plan?: string | null;
    membership_expires_at?: string | null;
  };

  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const updates: string[] = [];
  const params: (string | number | null)[] = [];

  if (body.name !== undefined) {
    const trimmed = body.name.trim();
    if (!trimmed) return c.json({ error: 'name cannot be empty' }, 400);
    updates.push('name = ?');
    params.push(trimmed);
  }

  if (body.phone !== undefined) {
    const trimmed = body.phone.trim();
    if (!trimmed) return c.json({ error: 'phone cannot be empty' }, 400);
    updates.push('phone = ?');
    params.push(trimmed);
  }

  if (body.password !== undefined) {
    if (body.password.length < 6) {
      return c.json({ error: 'Password must be at least 6 characters' }, 400);
    }
    const passwordHash = await hashPassword(body.password);
    updates.push('password_hash = ?');
    params.push(passwordHash);
  }

  if (body.is_active !== undefined) {
    let activeVal: number;
    if (typeof body.is_active === 'boolean') {
      activeVal = body.is_active ? 1 : 0;
    } else if (body.is_active === 0 || body.is_active === 1) {
      activeVal = body.is_active;
    } else {
      return c.json({ error: 'is_active must be 0 or 1' }, 400);
    }
    updates.push('is_active = ?');
    params.push(activeVal);
  }

  if (body.membership_plan !== undefined) {
    updates.push('membership_plan = ?');
    params.push(body.membership_plan);
  }

  if (body.membership_expires_at !== undefined) {
    updates.push('membership_expires_at = ?');
    params.push(body.membership_expires_at);
  }

  if (updates.length === 0) {
    return c.json({ error: 'No fields provided to update' }, 400);
  }

  params.push(id);

  try {
    await c.env.DB_CORE.prepare(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ? AND role = 'member'`
    )
      .bind(...params)
      .run();
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('UNIQUE')) {
      return c.json({ error: 'Phone number is already registered' }, 409);
    }
    throw err;
  }

  const updated = await c.env.DB_CORE.prepare(
    `SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ? LIMIT 1`
  )
    .bind(id)
    .first<PublicUser>();

  return c.json({ member: updated });
});

/**
 * Log an attendance check-in for a member in DB_PROGRESS.
 */
adminRoutes.post('/members/:id/checkin', async (c) => {
  const memberId = c.req.param('id');

  const member = await c.env.DB_CORE.prepare(
    `SELECT id FROM users WHERE id = ? AND role = 'member' LIMIT 1`
  )
    .bind(memberId)
    .first<{ id: string }>();

  if (!member) {
    return c.json({ error: 'Member not found' }, 404);
  }

  let checkedInAt = new Date().toISOString();
  try {
    const body = await c.req.json<{ checked_in_at?: string }>();
    if (body?.checked_in_at) {
      checkedInAt = body.checked_in_at;
    }
  } catch {
    // Optional body; empty request uses current timestamp
  }

  const attendanceId = generateId();

  await c.env.DB_PROGRESS.prepare(
    `INSERT INTO attendance (id, user_id, checked_in_at) VALUES (?, ?, ?)`
  )
    .bind(attendanceId, memberId, checkedInAt)
    .run();

  return c.json(
    {
      attendance: {
        id: attendanceId,
        user_id: memberId,
        checked_in_at: checkedInAt,
      },
    },
    201
  );
});

export default adminRoutes;
