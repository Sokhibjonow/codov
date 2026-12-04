# Operations

The Russian [`README.md`](../README.md) has the step-by-step setup (local, own VPS, Vercel). This page
is the short technical reference.

## Environments

| Where | Database | Files | Notes |
|---|---|---|---|
| Local | PostgreSQL 16, `DATABASE_URL` from `.env` | `UPLOAD_DIR` on disk | `npm run dev` |
| Vercel (production) | Neon | Vercel Blob | build runs `prisma migrate deploy && next build` |
| Own VPS | PostgreSQL in Docker | disk volume | Caddy terminates HTTPS, nightly backups at 03:00 kept 14 days |

Production is **www.codov.uz** on Vercel.

## Environment variables

| Name | Used for |
|---|---|
| `DATABASE_URL` | Postgres connection (pooled on Vercel) |
| `SESSION_SECRET` | signs the session cookie — rotating it logs everyone out |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | AI review of submissions |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_CHANNEL` | The gift bot (optional, see below) |
| `BLOB_READ_WRITE_TOKEN`, `BLOB_STORE_ID` | Vercel Blob uploads |
| `UPLOAD_DIR` | upload folder when not on Vercel |
| `GOOGLE_SITE_VERIFICATION` | Search Console meta tag |
| `TELEGRAM_ADMIN_CHAT_ID` | the admin's chat: trial lesson requests and their reminders |
| `CRON_SECRET` | protects `/api/cron/leads` (trial reminders), called every 5 min by an outside scheduler |
| `NEXT_PUBLIC_YANDEX_METRIKA_ID` | Yandex Metrica on the public pages; empty = no analytics. Inlined at build: redeploy after changing it |

A local `.env.neon` (never committed, never printed) holds the production connection string for
one-off maintenance scripts.

## Branches and releases

- `main` — what is live. Pushing to it triggers a Vercel production deploy.
- `landing-demo` — the working branch; Vercel builds a preview URL for it.

Release:

```powershell
git checkout main; if ($?) { git pull --ff-only origin main }; if ($?) { git merge --ff-only landing-demo }; if ($?) { git push origin main }; git checkout landing-demo
```

PowerShell 5.1 has no `&&`, hence the `if ($?)` chain.

Deploy status for a commit:

```bash
curl -s https://api.github.com/repos/Sokhibjonow/codov/commits/<sha>/status
```

## A separate database for previews

Until this is done, **preview deployments share the production Neon database**: a test request sent on a
preview lands among the real ones. Builds go through `scripts/vercel-build.mjs`, which runs
`prisma migrate deploy` only for production; a preview build skips it (its pages that need a new table fail
until production is deployed) unless the Preview environment has `PREVIEW_DATABASE_SEPARATE=1`.
To give the Preview environment its own Neon branch:

1. **Neon** (console.neon.tech → project codov → Branches → *Create branch*): name `preview`, parent the
   production branch. Prefer *Schema only* — the preview then has the tables without students' personal
   data; take *Current data* only if a copy of real data is acceptable.
2. On the new branch → *Connect*: copy the pooled string (host with `-pooler`) and the direct one.
3. **Vercel** → project codov → *Settings → Environment Variables*. If `DATABASE_URL` comes from the Neon
   integration (Storage tab), open *Storage → the Neon store → Settings* and untick **Preview** for it first.
   Then add for the **Preview** environment only: `DATABASE_URL` = pooled string,
   `DATABASE_URL_UNPOOLED` = direct string, and `PREVIEW_DATABASE_SEPARATE` = `1` (lets preview builds
   migrate their own branch). Production keeps its values.
   (Alternative: the Neon integration's *preview branching* option creates a branch per preview deployment
   automatically and deletes it with the deployment.)
4. Leave `TELEGRAM_ADMIN_CHAT_ID` and `CRON_SECRET` unset for Preview, so previews never message the admin.
5. Redeploy the preview (*Deployments → … → Redeploy*, or push to `landing-demo`). The build migrates the
   empty branch; then create an admin for it (`npm run create-admin` with the branch's direct string as
   `DATABASE_URL`).
6. Check: the deployment's build log shows the migrations applied, and a request sent on the preview does
   not appear in `/admin/leads` on www.codov.uz.

Files: preview and production still share the Vercel Blob store; uploads made on a preview are real files.

## Migrations on a live database

`prisma migrate deploy` runs as part of the build, before the new code serves traffic. Keep changes
additive (new tables, new columns with defaults); anything destructive needs its own data migration
step and a separate release.

## Scripts

| Command | What it does |
|---|---|
| `npm run create-admin -- [login] [name]` | create the teacher account or reset its password (prints the password once) |
| `npm run move-to-vercel -- --yes` | copy local data (courses, users, submissions, files) to Neon + Blob |
| `scripts/copy-monaco.mjs` | runs on `postinstall`, copies the editor assets into `public/monaco` |
| `scripts/pack-for-server.ps1` | builds the `to-server` bundle for the VPS deployment |

Course content is imported by scripts kept with the content, outside this repository — see
[content-pipeline.md](content-pipeline.md).

### Checking the frames that run student code

Every frame with a student's page is sandboxed without `allow-same-origin` and carries `frameCsp`
(`src/lib/preview.ts`): requests only to `/media/api/`, no forms sent. `allow-popups` is only in the
student's own editor (`EDITOR_SANDBOX`). Two checks in real Chrome, run against a local site. They need
`playwright-core`, given with `PLAYWRIGHT_CORE` (a path to its `index.mjs`, or the package name), and a
browser, given with `CHROME_PATH` (default: Google Chrome on macOS). The site to check is `CHECK_ORIGIN`
(default `http://localhost:3000`). Nothing secret is stored in the scripts: the database comes from
`DATABASE_URL` (local only, refused otherwise), and sessions are signed with `SESSION_SECRET`.

| Command | What it does |
|---|---|
| `npx tsx scripts/security/task-autotests-csp.mts <content root> [lesson]` | every task's autotests under the frame policy: solutions pass, starters don't, nothing blocked. `CHECK_CONNECT_SRC="'none'"` shows which tasks need requests |
| `npx tsx scripts/security/seed-harmful-work.mts [studentId]` | **local database only** (meant for the demo one): an accepted "harmful" work that tries to leave its frame, also as the editor draft; links a parent if none |
| `npx tsx scripts/security/frame-isolation.mts` | opens the review, parent, editor and portfolio pages with that work as teacher, parent and student; exit code 1 if anything leaks |

## Health and backups

- `GET /api/health` — liveness check.
- Neon keeps point-in-time history; the VPS setup writes nightly dumps to `data/backups`.
- The course sources (lesson texts, model solutions, handouts, layouts) live only on the teacher's
  machine — they are the one thing without an automatic copy.


## Telegram gift bot

The first stop after a video. The bot works only for subscribers of the Telegram channel
(`TELEGRAM_CHANNEL`, default `@codovvv`, checked with getChatMember on every action).
Then the viewer gets the PDF promised in the video and,
from the menu under the input field («Sovg‘alar», «Bepul darslar», «Onlayn guruh», «Savol berish»),
goes to the free lessons on the site (`/register?kurs=start|js`), the channel or the online group
(`src/app/api/telegram/webhook/route.ts`). A deep link `t.me/<bot>?start=<video>` records which video brought
the person (`BotUser.source`); `giftForSource` in `src/lib/gifts.ts` picks the PDF (`js…`/`viral…` →
JavaScript cheat sheet, anything else → the 30-day plan; a bare /start — typed after a Short — gets both).
The PDFs live in `public/sovga`. Everyone who pressed Start is listed on /admin/leads.

1. @BotFather → /newbot → copy the token.
2. Vercel env (Production): `TELEGRAM_BOT_TOKEN`. Optional: `TELEGRAM_CHANNEL` (default `@codovvv`),
   `TELEGRAM_WEBHOOK_SECRET` (otherwise derived from the token).
   Make the bot an **administrator** of the channel — without that Telegram won't tell it who is subscribed and
   the check lets everyone through (/admin/leads shows a red warning).
3. Redeploy, then /admin/leads → «Botni ulash»: sets the webhook, the command menu and the bot's description.

## Privacy policy and cookies

The policy lives at `/maxfiylik` (Uzbek and Russian, text in `src/lib/privacy.ts`) and follows the Law
"On Personal Data" (ZRU-547, as amended by ZRU-1125 of 26.03.2026: only biometric, genetic and telecom-subscriber
data must stay in Uzbekistan; we store none of them, everything else is on EU servers of certified providers).

- Sign-up on `/register` requires the consent checkbox; the server action checks it too.
- Public pages show a one-time cookie notice (`CookieNotice`): the site only has necessary cookies
  (`cubick_session`, `cubick_locale`, `cubick_theme`, `codov_cookies`), so it informs and does not ask for consent.
- When you add a stored field, a cookie, an analytics script or an outside service (AI, storage, messaging),
  add it to `src/lib/privacy.ts` and move the date there. Requests to see or delete data come to @codov_admin and
  must be answered within 30 days.
