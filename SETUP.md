# Fun Friday Treasure Hunt — Setup Guide

A realtime QR relay treasure hunt: people register with Google, you press
**Start**, the app shuffles everyone equally into 20 teams, and each team
races through the same 20 QR-code stations — each in a different order —
taking turns person-by-person.

## How the game works

- **Registration phase**: everyone opens the site, signs in with Google, and
  is auto-registered. You watch the live count on `/admin`.
- **Start**: you press *Start the hunt*. The app randomly shuffles all
  players equally into **20 teams** (200 → 20 teams of 10; fewer people →
  smaller equal teams, ±1). Person 1 does task slot 1, person 2 does slot 2,
  … wrapping back to person 1 once everyone has gone (with 10 people and
  20 tasks, each person plays twice).
- **Same 20 tasks, different order per team**: team 1 goes station
  1→2→…→20, team 2 goes 2→3→…→20→1, and so on (a rotation). At any moment
  every team needs a *different* station, so there are never queues — and
  you still only print/stick 20 QR codes, one per station.
- **A turn**: the current player taps **Enter the game** → sees the station's
  location hint → walks there → scans the printed QR with their phone
  camera → the task is revealed → the pair does it → types the **secret
  code** (from the volunteer strip) → turn passes live to the next teammate.
- **The helper**: the person who did the previous task collaborates with the
  current player (the app tells both of them).
- **Everyone else** watches the live blueprint: who's done, who's playing,
  who's next.
- First team to finish all 20 tasks wins; the finish-line leaderboard shows
  ranks live.

## 1. Create the Supabase project (~4 min)

1. Go to https://supabase.com → New project (free tier is plenty).
2. Once created, open **SQL Editor**, paste the whole contents of
   `supabase/schema.sql`, and click **Run**.
3. Go to **Project Settings → API** and copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` `secret` key → `SUPABASE_SERVICE_ROLE_KEY`

## 2. Enable Google sign-in (~4 min)

1. In Supabase: **Authentication → Providers → Google** — note the
   **Callback URL** shown there (`https://<ref>.supabase.co/auth/v1/callback`).
2. Go to https://console.cloud.google.com → APIs & Services →
   **Credentials → Create credentials → OAuth client ID** (type: Web
   application). If asked, configure the consent screen first (External,
   just app name + your email).
3. Add the Supabase callback URL from step 1 under **Authorized redirect
   URIs**. Create it, copy the **Client ID** and **Client secret**.
4. Back in Supabase's Google provider settings: paste both, enable, save.
5. After you deploy (step 3), also set in Supabase
   **Authentication → URL Configuration**:
   - Site URL: `https://your-app.vercel.app`
   - Redirect URLs: `https://your-app.vercel.app/auth/callback`
     (add `http://localhost:3000/auth/callback` too for local testing)

## 3. Deploy to Vercel (~3 min)

```bash
cd fun-friday-hunt
git init && git add -A && git commit -m "Fun Friday treasure hunt"
npx vercel   # or push to GitHub and import at vercel.com/new
```

In the Vercel project settings → **Environment Variables**, add everything
from `.env.example` with real values:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | from step 1 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from step 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | from step 1 (keep secret!) |
| `ADMIN_EMAILS` | your Google account email (comma-separate to add co-hosts) |
| `NEXT_PUBLIC_SITE_URL` | your final Vercel URL |

Redeploy after setting them.

## 4. Before the event

1. Open `/admin` (only your Google account can) and edit the **20 tasks**:
   title, description, the location hint, and the secret code. Save.
2. Click **Print QR codes** — one page per station. Stick each QR at its
   spot, and cut off / hand the *volunteer strip* (the secret code) to a
   volunteer at that station, or hide it as part of the task.
3. Do a dry run with 2-3 colleagues: register, Start, scan, complete, then
   **Full wipe** on `/admin` to reset for the real event.

## 5. On the day (1 hour)

1. Share the site URL / a QR of the URL on the floor. Everyone signs in —
   watch the live counter on `/admin`.
2. Press **🚀 Start the hunt**. Every phone flips to its team screen
   instantly.
3. Watch the live progress bars per team on `/admin`.
4. Winners = the finish-line leaderboard. 🏆

## Local development

```bash
cp .env.example .env.local   # fill in real values
npm install
npm run dev                  # http://localhost:3000
```

## Notes

- **Task codes are server-secret**: players can't read the tasks table at
  all; tasks are revealed only via the QR scan when it's their turn, and
  codes are checked server-side.
- **Live updates** use Supabase Realtime with a 10-second polling fallback,
  so 200 phones stay in sync within a second or two.
- **Late joiners** after Start see a "find the host" message — you can tell
  them to shadow any team.
- **Reset to registration** keeps registrations (re-draws teams);
  **Full wipe** clears everything.
