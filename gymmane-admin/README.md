# gymmane-admin

Web Admin Panel for **GymMane** built with React, TypeScript, Vite, and Tailwind CSS.

## Local Development

1. Configure environment variables (already pre-created as `.env`):
   ```bash
   cp .env.example .env
   ```
   Default `.env`:
   ```env
   VITE_API_URL=http://127.0.0.1:8787
   ```

2. Install dependencies and start the dev server:
   ```bash
   npm install
   npm run dev
   ```

3. Ensure `gymmane-api` is running on `http://127.0.0.1:8787` and sign in with your admin account.

## Cloudflare Pages Deployment

1. Connect this directory/repository in **Cloudflare Pages**.
2. Configure build settings:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add the environment variable in Cloudflare Pages **Settings → Environment variables**:
   - `VITE_API_URL` = your deployed `gymmane-api` Worker URL (e.g., `https://gymmane-api.<subdomain>.workers.dev`)
4. `public/_redirects` (`/* /index.html 200`) is included for SPA routing.
