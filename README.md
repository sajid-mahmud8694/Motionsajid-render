# Motion Sajid v2.0 — Hardened Full-Stack Licensed Studio

## Hidden Owner Admin URL
- Your Owner Admin Login is completely hidden from the public homepage and studio UI.
- Access it directly on any domain at: **`https://your-domain.app/#/sajidadmin`** (or `http://localhost:5173/#/sajidadmin` locally).

## 1. Configure `.env` (Local PC) or Vercel Environment Variables (Production)
Copy `.env.example` to `.env` (never commit `.env` to Git) and set:
- `ADMIN_USERNAME` = your owner username
- `ADMIN_PASSWORD` = your owner password
- `JWT_SECRET` = any random 64-character secret string (e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
- `OWNER_NAME` = `Sajid`
- `OWNER_WHATSAPP` = `+88016502012472`
- `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (for Vercel cloud production)

## 2. Run Locally on Windows PC
1. Extract ZIP to `E:\work\Motion-Sajid` and create `.env` with the variables above.
2. Double-click **`START-MOTION-SAJID.bat`**.

## 3. Deploy to Vercel + Supabase
1. Run `supabase/schema.sql` in Supabase SQL Editor (sets up tables + deny-all RLS).
2. Push this folder to GitHub and import into Vercel.
3. Add the environment variables above in Vercel -> **Settings -> Environment Variables** and redeploy.
