# Agronomist Weekly Report

A mobile-first, offline-capable Progressive Web App for agronomists and field
teams to record weekly field activities and automatically generate & email a
professional Weekly Report to management — replacing manual Excel/Word
reporting.

Built for Android smartphones, tablets, and desktops, and designed to keep
working reliably in areas with weak internet connectivity.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla JS (ES modules), no bundler required, hash-routed SPA |
| Offline storage | IndexedDB (app shell cached by a Service Worker) |
| Maps | Leaflet (via CDN), falls back to a list view offline |
| Hosting | Netlify (static `public/` + Netlify Functions) |
| Backend API | Netlify Functions (Node.js) |
| Database | PostgreSQL (any host — Neon/Supabase/RDS/Railway) |
| Email | Nodemailer over SMTP, server-side only (Netlify env vars) |
| Auth | JWT session tokens signed server-side |

No frontend build step is required for local development — every module is a
plain `<script type="module">` file. `build.js` is a zero-dependency Node
script Netlify runs on deploy purely to sanity-check required files exist and
to stamp a fresh service-worker cache version.

## Project layout

```text
agronomist-weekly-report/
├── public/                    # Deployed static site (Netlify publish dir)
│   ├── index.html
│   ├── manifest.json           # PWA manifest
│   ├── service-worker.js       # Offline app-shell cache + API network-first
│   ├── css/styles.css
│   └── src/
│       ├── app.js               # Hash router + bootstrap
│       ├── data-seed.js         # Demo/offline-mode seed data
│       ├── components/          # ui.js (header/nav/badges), mapView.js
│       ├── forms/               # activityForm, farmerVisitForm, farmPlotForm,
│       │                        # trainingForm, supplierVisitForm, gpsCapture,
│       │                        # photoCapture
│       ├── hooks/               # useOnlineStatus.js, useWeek.js
│       ├── pages/               # one file per route (home, weekly-report,
│       │                        # activities, farmers, training, suppliers,
│       │                        # map, reports, managerDashboard, admin, profile)
│       ├── services/             # db.js (IndexedDB), geo.js, api.js, auth.js,
│       │                        # sync.js, activityStore.js, reportStore.js,
│       │                        # reportGenerator.js, exportService.js
│       └── utils/                # utils.js, imageUtils.js
├── netlify/functions/           # Serverless backend (Node.js)
│   ├── _db.js, _auth.js          # shared Postgres pool + JWT helpers
│   ├── _reportNarrative.js       # server-side mirror of reportGenerator.js
│   ├── login.js, bootstrap.js
│   ├── activities.js, reports.js, farmers.js, suppliers.js, photos.js
│   ├── send-report-email.js      # secure server-side email automation
│   ├── export.js                 # server-wide CSV export (manager/admin)
│   └── admin-config.js           # email recipients / app config (admin)
├── database/
│   ├── schema/schema.sql          # full relational schema (PostgreSQL)
│   └── migrations/                # reference-data + demo user seed scripts
├── reports/                       # (gitignored) local report export scratch space
├── netlify.toml
├── build.js
├── package.json
└── .env.example                   # copy to .env for local netlify dev — NEVER commit real .env
```

## How the offline-first workflow works

1. **Every save writes to IndexedDB first.** Activities, farmer visits, farm
   plots, training reports, supplier visits, and photos are never lost even
   with zero connectivity (Section 18).
2. **Every save also enqueues an "outbox" entry.** `services/sync.js` drains
   this queue whenever the browser fires `online`, on a 60s interval, and on
   demand from the Sync Status button on the Profile page.
3. **GPS capture** (`services/geo.js`) uses `navigator.geolocation`, which
   works fully offline using the device's GPS chip.
4. **Photos** are compressed client-side (`utils/imageUtils.js`, canvas
   re-encode to JPEG at a max dimension) before being stored, keeping local
   storage and eventual sync payloads small.
5. **The Weekly Narrative Report** (`services/reportGenerator.js`) is
   generated entirely client-side from local data, so **Review → Generate →
   Preview** all work offline. Only the final **Submit → Send Email** step
   needs connectivity — and even that is queued via the outbox if submitted
   while offline, then retried automatically.

## Setting up a real backend (optional — the app works in demo/offline mode without this)

1. Provision a Postgres database (Neon, Supabase, Railway, RDS, etc.).
2. Run `database/schema/schema.sql` against it, then the migration scripts in
   `database/migrations/` in order.
3. In Netlify: **Site settings → Environment variables**, set the variables
   listed in `.env.example` (`DATABASE_URL`, `JWT_SECRET`, `SMTP_*`,
   `EMAIL_FROM`, `DEFAULT_MANAGER_EMAIL`, `DEFAULT_CC_EMAILS`).
4. Replace the placeholder bcrypt hashes in
   `database/migrations/002_seed_demo_users.sql` with real hashes for your
   users (`bcryptjs.hashSync(password, 10)`), or build a small admin script to
   insert users with hashed passwords.
5. Connect the GitHub repo to Netlify (**Deploys → automatic on push to
   `main`**, with PR deploy previews enabled by default on Netlify).

**Never commit `.env`.** Secrets only ever live in Netlify's Environment
Variables UI and are read by `netlify/functions/*.js` via `process.env`.

## Demo accounts (offline-capable, no backend required)

| Role | Email | Password |
|---|---|---|
| Agronomist | agronomist1@example.com | demo1234 |
| Agronomist | agronomist2@example.com | demo1234 |
| Manager | manager1@example.com | demo1234 |
| Admin | admin1@example.com | demo1234 |

These are seeded in `public/src/data-seed.js` and let you fully explore the
app (including offline) before a backend is connected. When a real backend
*is* connected and reachable, `services/auth.js` tries it first and only
falls back to demo mode if the request fails or the account isn't found
server-side.

## Deploying to Netlify

1. Push this repository to GitHub.
2. In Netlify: **Add new site → Import an existing project → GitHub** → select
   the repo.
3. Build command: `node build.js` (already set in `netlify.toml`).
4. Publish directory: `public` (already set in `netlify.toml`).
5. Functions directory: `netlify/functions` (already set in `netlify.toml`).
6. Set environment variables (Section above) before triggering the first
   production deploy that needs the real backend.
7. Every push to `main` deploys to production; every pull request gets an
   automatic Deploy Preview — both behaviors are Netlify defaults, no extra
   config needed beyond what's already in `netlify.toml`.

## Extending beyond Indonesia / coffee / one program (Section 28)

Nothing in the schema or UI hard-codes Indonesia, a single crop, or a single
program:

- `Countries`, `Regions`, `Crops`, `CropYears`, `Programs` are all normal
  configurable reference tables (`database/schema/schema.sql`), editable from
  the Admin page (`pages/adminPage.js`) or directly via SQL/API.
- `WeeklyReports` and `Activities` both carry `RegionID`, `CropID`,
  `CropYearID`, and `ProgramID` foreign keys, so filtering/reporting by any of
  these dimensions requires no schema change — only new rows in the
  reference tables.
- Training topics already include 4C, Rainforest Alliance, EUDR, and
  Traceability as first-class selectable topics, ready to expand to more
  certification programs.
