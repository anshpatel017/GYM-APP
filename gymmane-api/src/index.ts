import { Hono } from 'hono';
import { cors } from 'hono/cors';
import adminRoutes from './routes/admin';
import authRoutes from './routes/auth';
import syncRoutes from './routes/sync';
import type { AppEnv } from './types';

const app = new Hono<AppEnv>();

app.use(
  '*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  })
);

app.get('/', (c) => {
  return c.json({ ok: true, service: 'gymmane-api', health: '/health' });
});

app.get('/health', (c) => {
  return c.json({ ok: true, service: 'gymmane-api' });
});

app.route('/auth', authRoutes);
app.route('/admin', adminRoutes);
app.route('/sync', syncRoutes);

app.notFound((c) => {
  return c.json({ error: 'Not Found' }, 404);
});

app.onError((err, c) => {
  console.error('Unhandled error:', err);
  return c.json({ error: 'Internal Server Error' }, 500);
});

export default app;
