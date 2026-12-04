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
| `CRON_SECRET` | protects `/api/cron/leads` (trial reminders) and `/api/cron/telegram` (deadline reminders, weekly reports), both called every 5 min by an outside scheduler |
| `DAILY_API_KEY` | video rooms for online lessons (Daily.co); empty = no calls in production |
| `RECORDING_RELAY_URL`, `RECORDING_RELAY_SECRET` | the Cloudflare Worker that carries lesson recordings to Telegram; empty = recording is off |
| `TELEGRAM_RECORDINGS_CHAT_ID` | the private channel with recordings (captions are fixed and summaries sent there); falls back to `TELEGRAM_ADMIN_CHAT_ID` |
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

Since 2026-12-04 previews have their own database: the Neon branch **`preview`** of project codov (schema
copied from production, no data, never auto-deleted). One branch serves every preview deployment.
Builds go through `scripts/vercel-build.mjs`, which runs `prisma migrate deploy` for production, and for
previews only when the Preview environment has `PREVIEW_DATABASE_SEPARATE=1` (it has).

What is set where:

| Where | Setting |
|---|---|
| Vercel → Storage → the Neon store → connection settings | environments: **Production only**. Otherwise the integration injects the production `DATABASE_URL`, `POSTGRES_URL_NON_POOLING` (which migrations prefer) and the rest into Preview too |
| Vercel env, Preview only | `DATABASE_URL` = `preview` branch, pooled (host with `-pooler`); `DATABASE_URL_UNPOOLED` = same branch, direct; `PREVIEW_DATABASE_SEPARATE=1` |
| Vercel env, `SESSION_SECRET` | one value for Production, a different one for Preview: a preview cookie never opens production |
| Vercel env, Production only | `TELEGRAM_*`, `CRON_SECRET`: previews never message the admin or the bot's users. Telegram on a preview needs its own test bot |

Rebuilding the branch (e.g. after resetting it from production):

1. **Neon** → Branches → *Create branch*: name `preview`, parent `main`, *Schema only*.
2. A schema-only branch has every table but an **empty `_prisma_migrations`**, so the first
   `migrate deploy` would try to create existing tables and fail. Mark the migrations applied once,
   in Neon's SQL Editor **on the `preview` branch**: one row per folder in `prisma/migrations`
   (`migration_name` = folder name, `checksum` = `shasum -a 256` of its `migration.sql`,
   `applied_steps_count` = 0), guarded with `WHERE NOT EXISTS (SELECT 1 FROM "User")` so it can't touch
   a branch with data. (`npx prisma migrate resolve --applied <name>` per migration does the same from a
   machine that can reach Neon on port 5432.)
3. Put the branch's two strings into the Vercel Preview variables above, then push to `landing-demo`
   (or *Redeploy* a preview). The build log should say there is nothing to migrate.
4. Create the teacher account for it: `npm run create-admin` with the branch's direct string as
   `DATABASE_URL` (prints the password once — the owner runs it).
5. Check: a request sent on the preview does not appear in `/admin/leads` on www.codov.uz.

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

## Telegram for students and parents

The same bot also writes to students and parents who linked it, and to the teacher's chat.

- **Linking.** The student and parent home pages show a «Telegram» card while the bot is configured
  (`src/components/telegram/TelegramCard.tsx`). The button opens `t.me/<bot>?start=link-<token>`. The token is
  signed with `SESSION_SECRET` and works for 24 hours (`src/lib/telegram-link.ts`); the webhook stores the chat
  in `User.telegramChatId`. «Uzish» on the card unlinks. A blocked bot unlinks itself on the next message.
  One Telegram may be linked to several accounts (a parent and their child).
- **Parent link.** The admin student page, «Parents» card, has «Ссылка для родителя»: `t.me/<bot>?start=par-<token>`
  (child id, 7 days, signed; spent on first use through `JobRun` `parent-invite:<signature>`). Start in the bot
  creates a PARENT account (name from Telegram, login from the name, an unknown random password), ties it to the
  child and links the chat. No password is ever sent: the bot answers with «Kabinetga kirish», a sign-in link
  `/login/telegram/<token>` (15 minutes, once, `JobRun` `login-link:<signature>`), where the parent sets a password
  and is signed in (other sessions of the account end). `/kirish` (or `/login`) in the bot, from a chat linked to a
  parent account, sends a fresh link — also the way back after a forgotten password. The teacher's chat gets a
  note with the login. A chat that already belongs to a parent just gets the child added; the student's own chat
  is told to forward the link. The name is edited as usual on /admin/parents/<id>.
- **Events.** Every `notify()` (the bell) is copied to Telegram for linked people
  (`src/lib/telegram-notify.ts`, same text as the bell: `src/lib/notification-text.ts`). These events are copied:
  work reviewed, new task, deadline in 24 h, missed class (parents), answer to a help question,
  certificate, portfolio opened, announcement. The teacher's chat (`TELEGRAM_ADMIN_CHAT_ID`) also gets every
  handed-in work, next to requests and help questions.
- **On a clock** (`src/lib/telegram-jobs.ts`, called by the scheduler at `/api/cron/telegram`, see below):
  - every hour: deadline reminders for linked students, even if they don't open the site;
  - Sunday 19:00 Tashkent and the following 24 hours: the weekly report
    (`src/lib/weekly-report.ts`). Each linked student gets their week, each parent every child's week,
    and the teacher's chat the whole center. Each person is claimed in the database before sending
    (`User.weeklyReportAt`), so nobody gets it twice; reports go out in batches of 20 per call.
  - `JobRun` remembers when each job last ran.
- **Scheduler** (cron-job.org, next to the `/api/cron/leads` job): `GET https://www.codov.uz/api/cron/telegram`
  every 5 minutes, header `Authorization: Bearer <CRON_SECRET>` (the same value as for leads). Answers
  `{"ok":true,"deadlines":…,"reports":…,"adminReport":…}`; 401 without the right key. Calling it more often or
  twice at once is safe: every send is claimed in the database first (at most once, never twice).
- **Announcements**: /admin/announcements. Contests, events, news go to the bell of the chosen students
  and/or parents (all or one group) and to the Telegram of those linked. «Далее» shows how many people (and how
  many in Telegram) will get it; only then «Отправить». «Отправить только мне» is a test into the teacher's own
  bell and chat. Sent ones are listed below the form.
- Previews have no `TELEGRAM_*`, so nothing is sent and the card is hidden there.

## Online lessons

One-to-one video lessons on the site itself: /admin/online (schedule), `/admin/online/<id>/room` (teacher),
`/student/online/<id>` (student, inside their cabinet, under their own session). Recordings go only to a private
Telegram channel; the site, its servers and the database never hold a video file.

- **Schedule.** A slot is a student + weekday + Tashkent time + length (60 min by default) + an optional spare link
  (Google Meet). Lessons for the next 8 days are created from active slots on every visit of /admin/online and on
  every cron call (`src/lib/online/schedule.ts`). Changing or removing a slot drops only future lessons nobody has
  touched. A lesson card can be cancelled/restored and has its own topic and spare link.
- **Student link.** Normally `/student/online/<lessonId>` (reminders, the copy button and the cabinet's home card
  «Ближайший онлайн-урок» all lead there). Without a session the proxy sends the student to
  `/login?next=<that path>` and back after sign-in (`nextPathFor` in `src/lib/session-token.ts` only accepts paths
  inside the role's own area). «Вход по секретной ссылке без пароля» in the slot is for a student who has no
  account they use: their link is `/onlayn/<joinToken>` (public, noindex, the call fills the page), new every
  lesson; «Новая ссылка» replaces it. For other lessons that address only redirects to the cabinet, and the call API
  refuses the token.
- **Call across the cabinet.** The call lives in `StudentCallProvider` (`src/components/online/StudentCall.tsx`),
  mounted in `src/app/student/layout.tsx`, so it is not recreated while the student moves between the lesson,
  tasks and the editor. Once in, the video shrinks into a floating window (drag by its header, small/large; place
  kept per tab in sessionStorage). A full page reload does end the call: the student knocks again.
- **Student's work.** «Открыть работу ученика» in the teacher room shows, next to the video, the task the student
  has open (the page path is reported with every state poll, `OnlineLesson.studentPath`), its code as last
  autosaved (`CodeDraft`, read only, refreshed every 4 s; the editor saves at most 5 s after the first change while
  typing) and the result run in the teacher's own isolated frame (`src/lib/online/work.ts`,
  `StudentWorkPanel.tsx`). The console there is the teacher's run, not the student's.
- **Entry.** The student's «Войти на урок» opens 5 minutes before the start, the teacher's 15; both close 15 minutes after
  the end. The student waits in the waiting room until the teacher lets them in («Впустить»); a room holds two
  people at most. With lessons back to back the next student's knock is shown in the room, and «Завершить урок и перейти к следующему»
  ends this lesson (stopping and sending any recording) and opens the next room.
- **Video.** `src/lib/online/call/` hides the provider behind one `Call` interface (`createCall`). Production uses
  Daily (`daily.ts`, call object SDK, no Daily UI): the server creates a private room per lesson
  (`codov-<lessonId>`, knocking on, `max_participants` 2, closes at the lesson end) and gives the teacher an owner
  token (`src/lib/online/rooms.ts`). Free plan: 10,000 participant-minutes a month ≈ 83 one-hour lessons of two.
  Without `DAILY_API_KEY` dev uses `local.ts` (two tabs of one browser, BroadcastChannel + WebRTC) and production
  shows «Видео не подключено». Groups later = a new implementation of the same interface.
- **Recording** (teacher only, manual, Chrome or Edge on a computer). «Начать запись» records the teacher's screen
  share and microphone, no cameras; the student's voice only with the switch on. Without a screen share the button
  first offers to start one. The student sees «Идёт запись…» only while it runs. Each start/stop is a segment;
  the topic field goes into the caption. In the browser (`src/lib/online/recorder.ts`, mediabunny + WebCodecs):
  MP4, H.264 + AAC, fast start, at most 1920 px wide, 10 fps, a key frame every 20 s, ~1 Mbit/s target. A part is
  closed at 42 MB or 20 minutes, so every part plays on its own (Telegram on iPhone too) and stays under the
  50 MB Bot API limit.
  Measured on a Retina screen with code: ~0.9 Mbit/s, ~6.6 MB a minute, a part every ~6 minutes; code stays
  readable at every setting tried, including right after scrolling. A 500 kbit/s target is not reachable: the
  hardware encoder ignores it and key frames (~300 KB) dominate, so the target was raised to 1 Mbit/s and key
  frames made rarer.
- **Delivery.** Parts wait in IndexedDB (`src/lib/online/uploads.ts`) and go one by one: the site signs a ticket
  (`RECORDING_RELAY_SECRET`, HMAC, 2 hours: caption, size, duration) → the browser uploads the file straight to the
  Worker → the Worker streams it to `sendVideo` in the channel. Vercel never sees the file (its body limit is
  4.5 MB). Failed parts retry (15 s … 5 min), survive a closed tab and resume on the room page or /admin/online.
  Caption: student, date and time, topic, «Отрезок N · часть k из M» (M is added by editing the caption once the
  segment stops). After the lesson the channel gets «✅ Запись полная» or «⚠️ Запись неполная» with the parts that
  did not arrive (waits up to 20 minutes for late parts).
- **To the student.** Right after «Запись полная» the bot copies every part from the channel (`copyMessage`, the
  file is not uploaded again) to the student and their parents who linked Telegram, with a caption in their
  language (date, topic, segment, part k of M). Claimed in `OnlineLesson.studentSentAt` first: never twice. The
  summary in the channel says whom it went to, or why not (switched off, nobody linked, no
  `TELEGRAM_RECORDINGS_CHAT_ID`). «Отправить запись ученику» in the lesson card (on by default) switches it off for
  one lesson. An incomplete recording is not sent: forward the parts by hand. A blocked bot unlinks that chat.
- **Cron.** `/api/cron/telegram` also runs `runOnlineJobs()` (`src/lib/online/jobs.ts`): creates lessons, closes
  finished lessons and their Daily rooms, sends summaries, and 10–15 minutes before a lesson sends the student and
  their parents (if their Telegram is linked) a reminder with the link, in their language. No new scheduler job.
- **Database.** `OnlineSlot`, `OnlineLesson`, `RecordingSegment`, `RecordingPart` (number, duration, size, Telegram
  message id; never the video).

### Setting it up (owner)

1. **Telegram channel.** Create a private channel for recordings, add the site's bot (@Codov_uz_bot, the same bot
   as `TELEGRAM_BOT_TOKEN`) as an administrator who can post and edit messages. Get the channel id (`-100…`,
   e.g. forward a post to @userinfobot or open it in web.telegram.org).
2. **Worker.** In `deploy/cloudflare/recording-relay`: `npx wrangler login`, then `npx wrangler deploy`. Set the
   secrets yourself: `npx wrangler secret put TELEGRAM_BOT_TOKEN` (the same bot), `TELEGRAM_CHAT_ID` (the channel),
   `RELAY_SECRET` (a new long random string, e.g. `openssl rand -base64 48`). `ALLOWED_ORIGINS` in
   `wrangler.toml` lists the sites allowed to upload. Free plan: 100 MB request body, enough for 42 MB parts.
3. **Daily.** Make an account at daily.co, Developers → API key.
4. **Vercel** (Production only): `DAILY_API_KEY`, `RECORDING_RELAY_URL` (the Worker's `https://….workers.dev`),
   `RECORDING_RELAY_SECRET` (the same value as `RELAY_SECRET`), `TELEGRAM_RECORDINGS_CHAT_ID`. Redeploy. The
   «Подключение» box on /admin/online shows what is still missing. Previews have no `TELEGRAM_*`: no reminders,
   summaries or caption edits there.
5. **Trial call first.** Before real lessons: open a lesson room on the Mac (Chrome), the student link on a phone on
   Uzbek mobile internet (not Wi-Fi); check sound, video, screen share with code, and one short recording reaching
   the channel and playing on an iPhone. If calls are poor, the plan is P2P + TURN (Cloudflare TURN) behind the
   same `Call` interface.

### Testing locally

Without `DAILY_API_KEY` the room uses the local provider: open the teacher room and the student link in two tabs
of one Chrome. Tabs of one browser share one session, so for a click-through use a slot with the secret link on
(`/onlayn/<token>` needs no sign-in). The cabinet room itself needs Daily (two browsers, two sessions). For recordings without real Telegram, run the Worker under Node with a stand-in Telegram
(`TELEGRAM_API` points to it) and set `RECORDING_RELAY_URL`/`RECORDING_RELAY_SECRET` in the dev server's env.
Never use the production bot token for tests.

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
