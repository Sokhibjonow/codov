# Landing v2: reconnaissance and plan

Spec: «ТЗ: лендинг Codov» (1 December 2026). Work branch: `landing-demo`, one commit per task.

## 1. Where the public page lives

- `src/app/page.tsx` (`/`, Uzbek) and `src/app/ru/page.tsx` (`/ru`) render
  `src/components/landing/Landing.tsx`; signed-in users are redirected to their cabinet.
- `Landing.tsx` is one server component with every section: header, hero with the editor mock,
  «O‘qishning uch usuli» (offline / online / only Codov), START → BUILD → CREATE, AI Foundation,
  Digital Skills, «O‘qish qanday tashkil etilgan», «Qayerdan boshlash kerak», «Ota-onalarga», FAQ,
  Telegram contact, footer, cookie notice. Structured data (JSON-LD) is built from the same texts.
- `RevealOnScroll.tsx` + `globals.css` (`.reveal-ready [data-reveal]`) animate the cards.
- SEO: `src/lib/seo.ts` (`landingMetadata`), `src/lib/site.ts` (`CONTACTS`, `PRIVACY_PATH`),
  `src/app/sitemap.ts`, `public/og.png`.

## 2. Translations and theme

- `src/i18n/dictionaries/ru.ts` is the type source, `uz.ts` mirrors it; the landing texts sit in
  `t.landing`. Components receive `t: Dictionary`.
- `src/proxy.ts` pins the language of `/` and `/ru` through the `x-codov-locale` header; other pages
  use the `cubick_locale` cookie. `setLocale` (`src/i18n/actions.ts`) redirects to `/` or `/ru` when
  called from the public page.
- Theme: `cubick_theme` cookie, inline `themeScript` sets `<html data-theme>`, `ThemeSwitcher` toggles.
  Colours are CSS variables in `globals.css`; font is Nunito for everything (`layout.tsx`).

## 3. Leads, rate limit, /register

- `Lead` model exists (`name`, `phone`, `status NEW|CONTACTED`, `createdAt`, `contactedAt`).
  Leads are created only by `/register` (self sign-up into a trial group), which also creates the
  student account and notifies admins in the bell (`lead.new`).
- Rate limit: `src/lib/rate-limit.ts`, in-memory, 10 attempts per 15 min per key; `/register` uses
  `register:<ip>` and a hidden `website` honeypot.
- Phones: `normalizePhone` (`src/lib/users.ts`) → `+998XXXXXXXXX`; `maskUzPhone` / `formatPhone`
  (`src/lib/phone.ts`) for the input mask and display.
- Telegram: `src/lib/telegram.ts` (`tg()` helper, `TELEGRAM_BOT_TOKEN`); the bot @Codov_uz_bot already
  runs on this token, so admin notifications can reuse it with a new `TELEGRAM_ADMIN_CHAT_ID`.

## 4. Admin pages and access

- `src/app/admin/layout.tsx` builds the menu (`NavItem` supports a `badge`); every page and action
  calls `requireUser("ADMIN")`. The proxy only redirects.
- `/admin/leads` already exists: list + «связались» toggle + delete + the Telegram bot panel.
- Student creation: `createStudent` in `src/app/admin/students/actions.ts`; passwords come from
  `generatePassword`, are shown once through `ActionState.credentials`.
- There is no «change password on first login» in the project yet.

## 5. Plan per task

| Task | Files |
|---|---|
| 1 Lead form | `prisma/schema.prisma` + migration (extend `Lead`, more `LeadStatus` values), `src/lib/leads.ts`, `src/app/lead-actions.ts`, `src/components/landing/LeadForm.tsx`, dictionaries |
| 2 Telegram | `src/lib/leads.ts` (`notifyLeadTelegram`), `.env.example` |
| 3 Admin | `src/app/admin/leads/*`, admin layout badge, `User.mustChangePassword` + a password page for students, `/api/cron/leads` for trial reminders |
| 4 Home | `Landing.tsx` split into `LandingShell`, `HomePage`, sections; proxy + `setLocale` for new paths |
| 5 Directions | `src/lib/landing/directions.ts` (single config), `src/app/(kids|code|ai|office)`, `src/app/ru/*`, `DirectionPage.tsx` |
| 6 Guarantees / FAQ | `DirectionPage.tsx`, dictionaries |
| 7 Teacher, works, reviews | `src/lib/landing/showcase.ts` (owner fills it), sections render only with data |
| 8 Analytics / SEO | `src/lib/analytics.ts` (empty wrapper), utm capture in the form, `seo.ts`, OG images per page and language, sitemap, `codov.vercel.app` redirect |
| 9 Final check | typecheck, lint, build, browser at 360/390/768/1440, both themes and languages |
| 10 Design | header, cookie strip, fonts (Poppins uz / Montserrat ru headings), reveal timing, contrast |

## 6. Risks and open points

- Rate limiter and reminders: in-memory limiter does not survive scale-out (accepted in HANDBOOK).
  Trial reminders 2 h / 30 min before need something that runs every few minutes; Vercel Hobby
  crons run once a day, so `/api/cron/leads` is protected by `CRON_SECRET` and needs an external
  pinger (cron-job.org or a GitHub Actions schedule).
- «Temporary password changes on first login» needs a new `mustChangePassword` flag and a small page
  in the student area — the only change outside the landing besides the admin leads section.
- Teacher photo, works, reviews, platform screenshots: not provided yet, blocks stay hidden / text only.
- Codov Code price in sum is not approved: config value 600 000 so‘m for now.
- Public offer (oferta) page is referenced by the spec but not part of tasks 1–10: not created.
- Analytics counter not named: `track()` is an empty wrapper.
