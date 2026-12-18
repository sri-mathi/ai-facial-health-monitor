# Deployment Guide (GitHub + Vercel Hobby + Supabase Free Tier)

## 1. Supabase Setup
1. Create a free Supabase project.
2. Run `supabase/migrations/0001_initial_schema.sql` in the Supabase SQL Editor.
3. Enable Email Auth under **Authentication → Providers**.
4. Add your production Vercel URL (`https://your-app.vercel.app/**`) and `http://localhost:3000/**` to **Authentication → URL Configuration → Redirect URLs**.

## 2. Vercel Hobby Deployment
1. Push this repository to GitHub.
2. Import the repository in Vercel and set **Root Directory** to `frontend`.
3. Add Environment Variables in Vercel (never commit `.env.local` or `service_role` keys):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy. Vercel serves over HTTPS automatically, which is required by browsers for `navigator.mediaDevices.getUserMedia`.

## 3. Free-Tier Quotas & Limitations
- **Vercel Hobby:** Non-commercial usage; serverless/edge execution limits apply (rPPG runs in-browser, minimizing server usage).
- **Supabase Free Tier:** 500 MB database storage, 50,000 monthly active users, pauses after 7 days of inactivity.
- **MediaPipe WASM/Model:** Loaded from `cdn.jsdelivr.net` and `storage.googleapis.com` in the browser; requires client internet access during live scans.

