import { createMiddleware } from 'hono/factory';
import { verify } from 'hono/jwt';
import type { AppEnv, JWTPayload, PublicUser } from '../types';

export const USER_PUBLIC_COLUMNS =
  'id, phone, name, role, is_active, membership_plan, membership_expires_at, created_at';

/**
 * Check if a membership expiration timestamp/date has passed.
 * Date-only values (YYYY-MM-DD) are treated as valid through the end of that UTC day.
 */
export function isMembershipExpired(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return false;

  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(expiresAt)
    ? `${expiresAt}T23:59:59.999Z`
    : expiresAt;

  const expiryMs = Date.parse(normalized);
  if (Number.isNaN(expiryMs)) return true;

  return expiryMs < Date.now();
}

export function checkUserAccess(user: PublicUser): { ok: true } | { ok: false; reason: string } {
  if (user.is_active !== 1) {
    return { ok: false, reason: 'Account is inactive. Please contact your gym administrator.' };
  }
  if (user.role === 'member' && isMembershipExpired(user.membership_expires_at)) {
    return { ok: false, reason: 'Membership has expired. Please renew to continue.' };
  }
  return { ok: true };
}

/**
 * Verify Bearer JWT and load the authenticated user from DB_CORE.
 */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Missing or invalid Authorization header' }, 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return c.json({ error: 'Missing bearer token' }, 401);
  }

  const secret = c.env.JWT_SECRET;
  if (!secret) {
    return c.json({ error: 'Server JWT_SECRET is not configured' }, 500);
  }

  let payload: JWTPayload;
  try {
    payload = (await verify(token, secret, 'HS256')) as JWTPayload;
  } catch {
    return c.json({ error: 'Invalid or expired token' }, 401);
  }

  if (!payload.sub) {
    return c.json({ error: 'Invalid token payload' }, 401);
  }

  const user = await c.env.DB_CORE.prepare(
    `SELECT ${USER_PUBLIC_COLUMNS} FROM users WHERE id = ? LIMIT 1`
  )
    .bind(payload.sub)
    .first<PublicUser>();

  if (!user) {
    return c.json({ error: 'User not found' }, 401);
  }

  c.set('user', user);
  c.set('jwtPayload', payload);
  await next();
});

/**
 * Require the authenticated user to be an active admin.
 */
export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get('user');
  if (user.is_active !== 1) {
    return c.json({ error: 'Account is inactive' }, 403);
  }
  if (user.role !== 'admin') {
    return c.json({ error: 'Admin access required' }, 403);
  }
  await next();
});

/**
 * Require the authenticated user to be active and (for members) have a non-expired membership.
 */
export const requireActiveMember = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get('user');
  const access = checkUserAccess(user);
  if (!access.ok) {
    return c.json({ error: access.reason }, 403);
  }
  await next();
});
