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
| `ONLINE_VIDEO` | empty = online lessons in Google Meet (default); `daily` = video on the site itself |
| `DAILY_API_KEY` | only with `ONLINE_VIDEO=daily`: video rooms on the site (Daily.co) |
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
student's own editor (`EDITOR_SANDBOX`). A sandbox can't stop a frame from loading another site inside itself
(a fake «sign in again» on a codov page), so every frame outside the student's own editor has a guard
(`frameGuard` in `preview.ts`, `useFrameGuard`): the page reports itself with a secret on each load, and a load
without it replaces the frame with a notice (`FrameLeft`). Two checks in real Chrome, run against a local site. They need
`playwright-core`, given with `PLAYWRIGHT_CORE` (a path to its `index.mjs`, or the package name), and a
browser, given with `CHROME_PATH` (default: Google Chrome on macOS). The site to check is `CHECK_ORIGIN`
(default `http://localhost:3000`). Nothing secret is stored in the scripts: the database comes from
`DATABASE_URL` (local only, refused otherwise), and sessions are signed with `SESSION_SECRET`.

| Command | What it does |
|---|---|
| `npx tsx scripts/security/task-autotests-csp.mts <content root> [lesson]` | every task's autotests under the frame policy: solutions pass, starters don't, nothing blocked. `CHECK_CONNECT_SRC="'none'"` shows which tasks need requests |
| `npx tsx scripts/security/seed-harmful-work.mts [studentId]` | **local database only** (meant for the demo one): an accepted "harmful" work that tries to leave its frame, also as the editor draft; links a parent if none |
| `npx tsx scripts/security/frame-isolation.mts` | opens the review, help, lesson room, parent, editor and portfolio pages with that work as teacher, parent and student, and the home and direction page as a guest (the work is put «on the site» for the check and taken off after); then, after the work sends its frame to another site, checks the frame is gone (except in the student's editor); exit code 1 if anything leaks |

## Health and backups

- `GET /api/health` — liveness check.
- Neon keeps point-in-time history (how far back depends on the plan); the VPS setup would write nightly dumps to `data/backups`, but there is no VPS now.
- Once a week, a copy of the production database on the teacher's Mac: see «Weekly database copy» below.
- The course sources (lesson texts, model solutions, handouts, layouts) live only on the teacher's
  machine — they are the one thing without an automatic copy.


## Weekly database copy

Neon's history is the first way back, but it lives in the same account as the database. Once a week a full copy
goes to this Mac as well: [`scripts/backup/backup-db.sh`](../scripts/backup/backup-db.sh) writes one `pg_dump` file
(custom format, compressed) to `~/codov/backups`, keeps the last 8 (two months) and deletes older ones.
The copy holds personal data (names, phones, students' work): it stays outside the repository, readable only by
this user (`umask 077`); don't put it in a shared folder or a chat.

The connection string is never typed into a command or printed: the script reads it from the environment
(`BACKUP_DATABASE_URL`) or, when that is not set, from the macOS Keychain.

**Once, to set it up**

1. `brew install postgresql@N`, where N is the Postgres version of the Neon project (Neon → Settings → General);
   `pg_dump` must be at least that version. Put its `bin` first in `PATH`
   (`/opt/homebrew/opt/postgresql@N/bin`). The script stops and says so when the version is too old.
2. In Neon → Connect, take the **direct** connection string (without `-pooler` in the host) of the production
   branch, best of a read-only role (see the checklist below).
3. Put it in the Keychain; the command asks for it, so it doesn't stay in the shell history:

   ```bash
   security add-generic-password -s codov-neon-backup -a codov -w
   ```

   (To replace it later: the same command with `-U`. To remove: `security delete-generic-password -s codov-neon-backup`.)

**Every week** (a calendar reminder, e.g. Sunday evening):

```bash
bash scripts/backup/backup-db.sh
```

It ends with `Готово: …/codov_<date>.dump (<size>, таблиц с данными: <n>)`. A copy much smaller than last
week's, or fewer tables, is a reason to look before the old copies are pruned. Files the platform keeps in
Vercel Blob (photos, recordings) are **not** in this copy: only the database.

Variables: `BACKUP_DIR` (default `~/codov/backups`), `BACKUP_KEEP` (default 8).

**Restore into a local database** (to look at the data, or to check that a copy is usable — worth doing once a
month):

```bash
bash scripts/backup/restore-local.sh ~/codov/backups/codov_<date>.dump codov_restore
```

[`scripts/backup/restore-local.sh`](../scripts/backup/restore-local.sh) only works with a local Postgres
(`PGHOST` must be empty or `localhost`), refuses a database that already exists, creates the new one and loads
the copy into it (`pg_restore --no-owner --no-privileges --exit-on-error`), then prints the number of users and
works and the command to open the site on it:

```bash
DATABASE_URL=postgresql://$USER@localhost:5432/codov_restore npm run dev
```

A restored copy is real data: don't run reminders, the bot or scripts that send messages against it
(`TELEGRAM_BOT_TOKEN` unset), and drop it when done (`dropdb codov_restore`).

To bring production itself back, use Neon first (restore the branch to a moment before the problem, see the
checklist); `pg_restore` of a weekly copy into Neon is the last resort, since everything after the copy is lost.

**What to check in the Neon console** (the teacher, once, then every few months):

1. **Postgres version** (Settings → General): matches the `postgresql@N` installed for `pg_dump`.
2. **History / restore window** (Settings → Storage, «History retention»): how many days back a branch can be
   restored on the current plan; the weekly copy covers what is older.
3. **A test restore**: Branches → Create branch → «from a point in time» of yesterday; open it, see the data is
   there, delete the branch. Then you know the way back works before you need it.
4. **Production branch protected** (Branches → the main branch → «Protected»/default): it can't be deleted or
   reset by mistake; previews use their own branch (see «A separate database for previews»).
5. **A read-only role for the copy** (Roles → New role, then in the SQL editor
   `GRANT pg_read_all_data TO <role>;`): the Keychain then holds a string that can't change anything.
6. **Who has access** (Project settings → Members / the organisation): only the people who need it; two-factor
   sign-in on the Neon account.
7. **Passwords**: after anyone leaves, or if a string was ever pasted somewhere, reset the role's password
   (Roles → Reset password), then update Vercel's `DATABASE_URL`/`DATABASE_URL_UNPOOLED` and the Keychain item.
8. **Storage and compute against the plan's limits** (Usage / Billing): a database near the limit stops
   accepting writes.
9. **IP allow list**, if the plan has it (Settings → Network security): left open is normal for Vercel; just
   know which it is.

## Telegram gift bot

The first stop after a video. Start first asks for the language: two buttons under the greeting, Uzbek or
Russian (`BotUser.locale`; the menu's «🇺🇿🇷🇺 Til · Язык» button asks again). From then on the texts, the menu
under the input field and the site links are in that language (texts: `src/lib/gift-bot-texts.ts`).
The bot works only for subscribers of the Telegram channel
(`TELEGRAM_CHANNEL`, default `@codovvv`, checked with getChatMember on every action).
Then the viewer gets the PDF promised in the video and,
from the menu under the input field («Sovg‘alar», «Bepul darslar», «Onlayn guruh», «Savol berish»),
goes to the free lessons on the site (`/register?kurs=start|js`), the channel or the online group
(`src/app/api/telegram/webhook/route.ts`). A deep link `t.me/<bot>?start=<video>` records which video brought
the person (`BotUser.source`); `giftForSource` in `src/lib/gifts.ts` picks the PDF (`js…`/`viral…` →
JavaScript cheat sheet, anything else → the 30-day plan; a bare /start — typed after a Short — gets both).
The PDFs live in `public/sovga`. Everyone who pressed Start is listed on /admin/leads.

**Direction cheat sheets.** «📚 Materiallar» starts with four buttons — Codov AI, Code, Kids, Office: the bot sends
that direction's one-page cheat sheet in the person's language, then the trial-lesson button of that direction.
The eight PDFs (`public/sovga/codov-shpargalka-<direction>-<uz|ru>.pdf`) are made from
[`scripts/cheatsheets/sheets.mjs`](../scripts/cheatsheets/sheets.mjs) (the text) by:

```bash
PLAYWRIGHT_CORE=<path to playwright-core/index.mjs> npx tsx scripts/cheatsheets/make.mts
```

(Chrome is used to print; `PREVIEW=1` also writes PNG previews next to the script.) The script refuses to write a
sheet that runs past one A4 page, misses a font or the logo, or whose QR code doesn't read back as its link —
shorten the card in `sheets.mjs` then. The logo files in `scripts/cheatsheets/brand/` are copied unchanged from
the brand kit (`codov-brand-kit-v2/1-logo`); the fonts (Poppins, Montserrat, JetBrains Mono) are the site's own.
QR codes: trial request form of the direction page (`utm_source=pdf`, `utm_campaign=<direction>-<language>`), the
Telegram channel, Instagram.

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
  signed with `SESSION_SECRET`, works for 1 hour and once (`JobRun` `telegram-link:<signature>`,
  `src/lib/telegram-link.ts`); the webhook stores the chat in `User.telegramChatId`. A link never moves an account
  that is already tied to another chat: that chat is told about the attempt, and moving to a new Telegram takes
  «Uzish» on the card first (then a fresh link). A blocked bot unlinks itself on the next message.
  One Telegram may be linked to several accounts (a parent and their child).
- **Parent link.** The admin student page, «Parents» card, has «Ссылка для родителя»: the button makes a
  `ParentInvite` row and shows `t.me/<bot>?start=par-<token>` (the row id, signed; 48 hours; one open link per child:
  a new one closes the older). Start in the bot only writes down who pressed it (Telegram name, username, chat id),
  once, and asks the teacher: a message with «Подтвердить» / «Отклонить» in the admin chat
  (`TELEGRAM_ADMIN_CHAT_ID`; the buttons work there only) and the same buttons on the student's card. Until the
  teacher confirms, nothing is made, so a student with a second Telegram gets no parent account. On «Подтвердить»
  (`src/lib/parent-invites.ts`) a PARENT account is created (name from Telegram, login from the name, an unknown
  random password), tied to the child, and the chat is linked. No password is ever sent: the bot answers with
  «Kabinetga kirish», a sign-in link `/login/telegram/<token>` (15 minutes, once, `JobRun` `login-link:<signature>`),
  where the parent sets a password and is signed in (other sessions of the account end). `/kirish` (or `/login`) in
  the bot, from a chat linked to a parent account, sends a fresh link — also the way back after a forgotten
  password. A chat that already belongs to a parent just gets the child added; the student's own chat is told to
  forward the link. «Отклонить» tells the person it was not confirmed. The name is edited as usual on
  /admin/parents/<id>.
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

One-to-one lessons with a teacher. By default the lesson itself happens in **Google Meet** (tested by a year of
lessons, holds up on weak internet, free); the site gives the schedule, the reminders, the student's work in their
cabinet, the teacher's recording and its delivery. Pages: /admin/online (schedule), `/admin/online/<id>/room`
(teacher's lesson page), `/student/online/<id>` (student, inside their cabinet, under their own session),
`/onlayn/<token>` (a student without an account). Recordings go only to a private Telegram channel; the site, its
servers and the database never hold a video file.

- **Video mode.** `ONLINE_VIDEO` unset = Google Meet: no video on our pages, no waiting room (Meet has its own),
  «Войти на урок» / «Darsga kirish» is a plain link to the slot's Meet room in a new tab. `ONLINE_VIDEO=daily`
  switches the video on the site back on (Daily.co with `DAILY_API_KEY`; without the key, the local two-tab provider
  in dev and «Видео не подключено» in production). The code for that mode — the call layer
  (`src/lib/online/call/`, one `Call` interface), the waiting room, the floating video window — stays in the
  project. Server side, `src/lib/online/rooms.ts` picks the provider (`videoMode()`, `callProvider()`, `joinInfo()`:
  `meet` gives the slot's link; `createCall` refuses `meet`, since there is no call on the page).
- **Schedule.** A slot is a student + weekday + Tashkent time + length (60 min by default) + **one permanent Google
  Meet link** (required; no new link per lesson). Lessons for the next 8 days are created from active slots on every
  visit of /admin/online and on every cron call (`src/lib/online/schedule.ts`); each copies the slot's link, and a
  changed link reaches lessons already made. Changing or removing a slot drops only future lessons nobody has
  touched. A lesson card can be cancelled/restored and has its own topic and the «Отправить запись ученику» switch.
- **Way in.** The Meet button shows itself 5 minutes before the start and goes 15 minutes after the end, without a
  page reload (`MeetButton`): for the student on the home card «Ближайший онлайн-урок» and on the lesson page, for
  the teacher in the schedule and on the lesson page. The student's lesson page also leads to the tasks.
- **Student link.** Normally `/student/online/<lessonId>`. Without a session the proxy sends the student to
  `/login?next=<that path>` and back after sign-in (`nextPathFor` in `src/lib/session-token.ts` only accepts paths
  inside the role's own area). «Ученик без аккаунта: вход по секретной ссылке» in the slot: their link is
  `/onlayn/<joinToken>` (public, noindex; with Meet a simple page with the Meet button), new every lesson; «Новая
  ссылка» in the lesson card replaces it. For other lessons that address only redirects to the cabinet, and the
  lesson API refuses the token. The link works from an hour before the start until the room closes
  (`guestLinkState` in `src/lib/online/schedule.ts`): before that it only says when it opens, after it says the
  lesson is over. The Meet link is not in that page: the lesson API sends it with `state` while the room is open.
- **While the lesson is on (Meet).** `StudentCallProvider` (`src/components/online/StudentCall.tsx`, mounted in
  `src/app/student/layout.tsx`) knows the student's lesson of today. From 5 minutes before the start it reports
  the page the student has open every 10 s and on every move, and keeps a small badge on all cabinet pages: «Идёт
  онлайн-урок» (or «Идёт запись…» while the teacher records) with the Meet button. (With Daily the same provider
  holds the call and the floating video window; a full reload ends that call.)
- **Student's work.** «Открыть работу ученика» on the teacher's page shows the task the student has open
  (`OnlineLesson.studentPath`), its code as last autosaved (`CodeDraft`, read only, refreshed every 4 s; the editor
  saves at most 5 s after the first change while typing) and the result run in the teacher's own isolated frame
  (`src/lib/online/work.ts`, `StudentWorkPanel.tsx`). The console there is the teacher's run, not the student's.
- **Teacher's lesson page (Meet).** No video: the Meet button, «Показать экран», «Начать запись», topic,
  «Открыть работу ученика», «Завершить урок» (stops and sends the recording) and, with lessons back to back,
  «Завершить урок и перейти к следующему». The page opens 15 minutes before the start. Meet runs in another tab:
  recording goes on while this tab is in the background (checked with the tab hidden for 400 s: the part has every
  second and every frame; the part size is checked on every encoded packet, not only by a timer Chrome may slow
  down).
- **Recording** (teacher only, manual, Chrome or Edge on a computer). «Начать запись» records the shared window
  and the teacher's microphone (with Meet the microphone is taken when the recording starts; Meet keeps its own).
  Share the window with the code, not the Meet tab or the whole screen: otherwise the student's camera ends up in
  the recording. The student's voice is not recorded with Meet (with Daily: only with the switch on). The student
  sees «Идёт запись…» only while it runs. Each start/stop is a segment; the topic field goes into the caption. In the
  browser (`src/lib/online/recorder.ts`, mediabunny + WebCodecs): MP4, H.264 + AAC, fast start, at most 1920 px
  wide, 10 fps, a key frame every 20 s, ~1 Mbit/s target. A part is closed at 42 MB or 6 minutes, so every part
  plays on its own (Telegram on iPhone too) and stays under the 50 MB Bot API limit.
  Measured on a Retina screen with code: ~0.9 Mbit/s, ~6.6 MB a minute (a quiet screen gives 2–4 MB), so parts
  are closed by time, every 6 minutes; code stays
  readable at every setting tried, including right after scrolling. A 500 kbit/s target is not reachable: the
  hardware encoder ignores it and key frames (~300 KB) dominate, so the target was raised to 1 Mbit/s and key
  frames made rarer.
- **Delivery.** Nothing of a recording is stored on the teacher's computer: the part being recorded and the finished
  parts are only in the lesson tab's memory (`src/lib/online/uploads.ts`, ArrayBuffers: no IndexedDB, no Blob that
  Chrome could page to disk, no file). Parts go one by one: the site signs a ticket (`RECORDING_RELAY_SECRET`, HMAC,
  2 hours: caption, size, duration) → the browser uploads the bytes straight to the Worker → the Worker streams them
  to `sendVideo` in the channel → the site records the message id → the part's bytes are dropped. Vercel never sees
  the file (its body limit is 4.5 MB). Failed parts retry (15 s … 5 min) while the tab is open. The lesson page
  shows «Не отправлено частей: N (X МБ)» and asks before the tab is closed while something is unsent or recording;
  a tab closed anyway loses its unsent parts (the summary says so). Earlier versions kept parts in IndexedDB
  (`codov-recordings`): the lesson page and /admin/online delete that database on every visit.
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
  finished lessons (and Daily rooms), sends summaries, and about 5 minutes before a lesson (one starting within
  6 minutes, so with the 5-minute scheduler it lands 1–6 minutes before) sends the reminder: to the student and their
  parents who linked Telegram, in their language, buttons «Darsga kirish» (the Meet link) and «Topshiriqlar (Codov)»
  (the lesson page); to the teacher in `TELEGRAM_ADMIN_CHAT_ID`: the student's name, «Войти на урок» (Meet) and
  «Страница урока». With Daily: one button, the lesson page. No new scheduler job.
- **Database.** `OnlineSlot` (with `meetUrl`), `OnlineLesson` (`meetUrl` copied from the slot), `RecordingSegment`,
  `RecordingPart` (number, duration, size, Telegram message id; never the video).

### Setting it up (owner, Google Meet mode)

No Daily account is needed.

1. **Meet rooms.** In Google Meet (the teacher's Google account) make one permanent meeting per slot: «Новая
   встреча» → «Создать встречу для использования в будущем», copy the `https://meet.google.com/…` link. Paste it into
   «Ссылка Google Meet» of the slot on /admin/online (old slots without a link show «нет ссылки Meet»: open, paste,
   save). Meet's own waiting room decides who gets in: admit only your student.
2. **Telegram channel.** Create a private channel for recordings, add the site's bot (@Codov_uz_bot, the same bot
   as `TELEGRAM_BOT_TOKEN`) as an administrator who can post and edit messages. Get the channel id (`-100…`,
   e.g. forward a post to @userinfobot or open it in web.telegram.org).
3. **Worker.** In `deploy/cloudflare/recording-relay`: `npx wrangler login`, then `npx wrangler deploy`. Set the
   secrets yourself: `npx wrangler secret put TELEGRAM_BOT_TOKEN` (the same bot), `TELEGRAM_CHAT_ID` (the channel),
   `RELAY_SECRET` (a new long random string, e.g. `openssl rand -base64 48`). `ALLOWED_ORIGINS` in
   `wrangler.toml` lists the sites allowed to upload, `SITE_URL` the site where the Worker spends each ticket. Free
   plan: 100 MB request body, enough for 42 MB parts.
   Tickets work once: before sending, the Worker posts the ticket's nonce to `/api/online/relay-claim` (signed with
   `RELAY_SECRET`); the site answers ok only the first time (`JobRun` `relay-ticket:<nonce>`). The Worker's answer
   carries a proof (HMAC of the part id and the Telegram message id), and the site's `delivered` refuses a message
   id without it. **Order when updating:** deploy the Worker first, then the site (the new Worker still accepts the
   old site's tickets without a nonce; the new site needs the Worker's proof).
4. **Vercel** (Production only): `RECORDING_RELAY_URL` (the Worker's `https://….workers.dev`),
   `RECORDING_RELAY_SECRET` (the same value as `RELAY_SECRET`), `TELEGRAM_RECORDINGS_CHAT_ID`; check that
   `TELEGRAM_ADMIN_CHAT_ID` is set (the teacher's reminders). Leave `ONLINE_VIDEO` and `DAILY_API_KEY` unset.
   Redeploy. The «Подключение» box on /admin/online shows «Видео: Google Meet» and whether recordings are set up.
   Previews have no `TELEGRAM_*`: no reminders, summaries or caption edits there.
5. **Trial lesson first.** A slot for a test student a few minutes ahead: the Meet button on both sides, the
   reminder in Telegram, the student opens a task in the cabinet and the teacher sees the code, a 2-minute recording
   of the code window with Meet in front, the part in the channel, playing on an iPhone, the copy to the student.

To switch the video on the site back on later: `ONLINE_VIDEO=daily` + `DAILY_API_KEY` (daily.co → Developers →
API key) in Vercel, redeploy.

### Testing locally

The dev server runs in Meet mode by default. To try the Daily pages without an account, start it with
`ONLINE_VIDEO=daily`: the room uses the local provider (two tabs of one Chrome; tabs of one browser share one
session, so use a slot with the secret link: `/onlayn/<token>` needs no sign-in). For recordings without real
Telegram, run the Worker under Node with a stand-in Telegram (`TELEGRAM_API` points to it) and set
`RECORDING_RELAY_URL`/`RECORDING_RELAY_SECRET` in the dev server's env. Never use the production bot token for
tests. A browser driven by Playwright keeps every tab "visible": to check recording in a background tab, drive
plain Chrome over the DevTools protocol.

## Public offer

The offer (task 11 of the landing spec) has its place but is not published: `/oferta` (Uzbek) and `/ru/oferta`
(Russian) answer 404 while their text is empty, and nothing on the site links to them.

To publish it:

1. Paste the text into [`src/content/oferta.ts`](../src/content/oferta.ts), between the backticks of `uz` and `ru`
   (the comment there says how to mark headings and lists; replace any ` in the text with ').
2. Set `OFERTA_UPDATED` to the date of this edition.
3. Check both addresses locally (`npm run dev`, then `/oferta` and `/ru/oferta`).
4. Then, as a separate change: links in the footer and next to the trial form's agreement, `/oferta` in
   `robots.ts` (allow) and `sitemap.ts`.

A language without text stays a 404 even if the other one is published; the language switch then leads to that
language's home page.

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
