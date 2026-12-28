import { Hono } from 'hono';
import { sign } from 'hono/jwt';
import { checkUserAccess, isMembershipExpired, requireAuth } from '../middleware/auth';
import type { AppEnv, PublicUser, UserRow } from '../types';
import { generateId, hashPassword, verifyPassword } from '../utils/crypto';

const authRoutes = new Hono<AppEnv>();

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function toPublicUser(row: UserRow): PublicUser {
  const { password_hash: _ignored, ...publicUser } = row;
  return publicUser;
}

async function signUserToken(user: PublicUser, secret: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return sign(
    {
      sub: user.id,
      role: user.role,
      phone: user.phone,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    },
    secret,
    'HS256'
  );
}

/**
 * One-time bootstrap endpoint to create the initial gym owner (admin) account.
 * Disabled automatically once at least one admin exists in DB_CORE.
 */
authRoutes.post('/setup-admin', async (c) => {
  const existing = await c.env.DB_CORE.prepare(
    `SELECT COUNT(*) AS count FROM users WHERE role = 'admin'`
  ).first<{ count: number }>();

  if ((existing?.count ?? 0) > 0) {
    return c.json({ error: 'Admin account already exists. Setup is disabled.' }, 403);
  }

  let body: { name?: string; phone?: string; password?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const name = body.name?.trim();
  const phone = body.phone?.trim();
  const password = body.password;

  if (!name || !phone || !password) {
    return c.json({ error: 'name, phone, and password are required' }, 400);
  }
  if (password.length < 6) {
    return c.json({ error: 'Password must be at least 6 characters' }, 400);
  }
  if (!c.env.JWT_SECRET) {
    return c.json({ error: 'Server JWT_SECRET is not configured' }, 500);
  }

  const id = generateId();
  const passwordHash = await hashPassword(password);
  const createdAt = new Date().toISOString();

  try {
    await c.env.DB_CORE.prepare(
      `INSERT INTO users (id, phone, password_hash, name, role, is_active, membership_plan, membership_expires_at, created_at)
       VALUES (?, ?, ?, ?, 'admin', 1, NULL, NULL, ?)`
    )
      .bind(id, phone, passwordHash, name, createdAt)
      .run();
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('UNIQUE')) {
      return c.json({ error: 'Phone number is already registered' }, 409);
    }
    throw err;
  }

  const user: PublicUser = {
    id,
    phone,
    name,
    role: 'admin',
    is_active: 1,
    membership_plan: null,
    membership_expires_at: null,
    created_at: createdAt,
  };

  const token = await signUserToken(user, c.env.JWT_SECRET);
  return c.json({ token, user }, 201);
});

/**
 * Authenticate a member or admin with phone + password.
 */
authRoutes.post('/login', async (c) => {
  let body: { phone?: string; password?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const phone = body.phone?.trim();
  const password = body.password;

  if (!phone || !password) {
    return c.json({ error: 'phone and password are required' }, 400);
  }
  if (!c.env.JWT_SECRET) {
    return c.json({ error: 'Server JWT_SECRET is not configured' }, 500);
  }

  const row = await c.env.DB_CORE.prepare(
    `SELECT id, phone, password_hash, name, role, is_active, membership_plan, membership_expires_at, created_at
     FROM users
     WHERE phone = ?
     LIMIT 1`
  )
    .bind(phone)
    .first<UserRow>();

  if (!row) {
    return c.json({ error: 'Invalid phone or password' }, 401);
  }

  const validPassword = await verifyPassword(password, row.password_hash);
  if (!validPassword) {
    return c.json({ error: 'Invalid phone or password' }, 401);
  }

  const user = toPublicUser(row);
  const access = checkUserAccess(user);
  if (!access.ok) {
    return c.json({ error: access.reason }, 403);
  }

  const token = await signUserToken(user, c.env.JWT_SECRET);
  return c.json({ token, user });
});

/**
 * Return the authenticated user's info and membership status.
 */
authRoutes.get('/me', requireAuth, async (c) => {
  const user = c.get('user');
  const expired = user.role === 'member' && isMembershipExpired(user.membership_expires_at);
  const access = checkUserAccess(user);

  return c.json({
    user,
    membership: {
      is_active: user.is_active === 1,
      plan: user.membership_plan,
      expires_at: user.membership_expires_at,
      is_expired: expired,
      has_access: access.ok,
      ...(access.ok ? {} : { reason: access.reason }),
    },
  });
});

export default authRoutes;
