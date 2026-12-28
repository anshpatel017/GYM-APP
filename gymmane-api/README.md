# gymmane-api

Production-ready Cloudflare Workers + Hono + 3x D1 backend API for GymMane.

## Architecture

- **Runtime:** Cloudflare Workers (TypeScript, strict mode)
- **Framework:** Hono (`hono`, `hono/cors`, `hono/jwt`)
- **Auth:** Native Web Crypto PBKDF2-SHA256 (`100,000` iterations + 16-byte random salt) & HS256 JWT
- **Databases (Cloudflare D1):**
  - `DB_CORE` (`gym-core`): `users`, `profiles`, `user_settings`
  - `DB_WORKOUTS` (`gym-workouts`): `sessions`, `routines`, `custom_exercises`, `places`
  - `DB_PROGRESS` (`gym-progress`): `bodyweight`, `measures`, `notes`, `attendance`

---

## Local Setup

### 1. Install dependencies & configure secrets

```bash
npm install
cp .dev.vars.example .dev.vars
# Edit .dev.vars and set a strong JWT_SECRET
```

### 2. Apply all 3 D1 migrations locally

```bash
npx wrangler d1 execute gym-core --local --file=migrations/core.sql
npx wrangler d1 execute gym-workouts --local --file=migrations/workouts.sql
npx wrangler d1 execute gym-progress --local --file=migrations/progress.sql
```

### 3. Start the local dev server

```bash
npm run dev
```

The API will be available at `http://localhost:8787`.

---

## Production Deployment

1. Create the 3 D1 databases in Cloudflare:
   ```bash
   npx wrangler d1 create gym-core
   npx wrangler d1 create gym-workouts
   npx wrangler d1 create gym-progress
   ```
2. Update `database_id` values in `wrangler.jsonc`.
3. Apply remote migrations:
   ```bash
   npx wrangler d1 execute gym-core --remote --file=migrations/core.sql
   npx wrangler d1 execute gym-workouts --remote --file=migrations/workouts.sql
   npx wrangler d1 execute gym-progress --remote --file=migrations/progress.sql
   ```
4. Set production `JWT_SECRET`:
   ```bash
   npx wrangler secret put JWT_SECRET
   ```
5. Deploy:
   ```bash
   npm run deploy
   ```

---

## Testing with `curl`

### 1. Health check

```bash
curl http://localhost:8787/health
```

### 2. Bootstrap the first gym owner (admin) account

`POST /auth/setup-admin` only works when `0` admin accounts exist in `DB_CORE`:

```bash
curl -X POST http://localhost:8787/auth/setup-admin \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Gym Owner",
    "phone": "+919999999999",
    "password": "owner-password-123"
  }'
```

### 3. Login as admin

```bash
curl -X POST http://localhost:8787/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+919999999999",
    "password": "owner-password-123"
  }'
```

Save the returned `token` as `ADMIN_TOKEN`.

### 4. Create a member (Admin)

```bash
curl -X POST http://localhost:8787/admin/members \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -d '{
    "name": "Aarav Sharma",
    "phone": "+918888888888",
    "password": "member-password-123",
    "membership_plan": "Annual Pro",
    "membership_expires_at": "2027-12-31"
  }'
```

### 5. List members, update member, and log check-in (Admin)

```bash
# List members (supports ?search= and ?status=active|inactive)
curl "http://localhost:8787/admin/members?status=active" \
  -H "Authorization: Bearer ADMIN_TOKEN"

# Update member
curl -X PATCH http://localhost:8787/admin/members/MEMBER_ID \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -d '{ "membership_expires_at": "2028-01-31", "is_active": 1 }'

# Log attendance check-in
curl -X POST http://localhost:8787/admin/members/MEMBER_ID/checkin \
  -H "Authorization: Bearer ADMIN_TOKEN"
```

### 6. Login as member & check `/auth/me`

```bash
curl -X POST http://localhost:8787/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+918888888888",
    "password": "member-password-123"
  }'
```

Save the returned `token` as `MEMBER_TOKEN`:

```bash
curl http://localhost:8787/auth/me \
  -H "Authorization: Bearer MEMBER_TOKEN"
```

### 7. Push & pull sync data (Member)

```bash
# Push
curl -X POST http://localhost:8787/sync/push \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer MEMBER_TOKEN" \
  -d '{
    "profile": {
      "sex": "M",
      "age": 26,
      "h": 178,
      "w": 76.5,
      "act": 1.55,
      "goal": 2600,
      "handle": "@aarav",
      "badge": "PRO",
      "since": "2026-01-01"
    },
    "settings": { "units": "kg", "theme": "dark" },
    "sessions": [
      {
        "id": "sess_1",
        "d": "2026-11-27",
        "dur": 55,
        "r": "Push Day",
        "n": "Felt strong",
        "ex": [{ "id": "bench_press", "sets": [{ "w": 80, "r": 8 }] }]
      }
    ],
    "bodyweight": [{ "id": "bw_1", "d": "2026-11-27", "kg": 76.5 }]
  }'

# Pull
curl http://localhost:8787/sync/pull \
  -H "Authorization: Bearer MEMBER_TOKEN"
```
