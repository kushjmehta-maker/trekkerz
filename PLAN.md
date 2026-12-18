# Trekkerz MVP: build plan

Source briefs: [mvp-master-prompt.md](./mvp-master-prompt.md), [Trekkerz-business-plan.md](./Trekkerz-business-plan.md).

## Architecture

- **Web app:** Next.js 16 (App Router, React Server Components, Server Actions) + TypeScript, Tailwind CSS v4, shadcn/ui. Node 24 LTS.
- **Backend:** Supabase. Postgres + PostGIS, Auth (email OTP + Google), Storage, Row Level Security (RLS) on every table. No separate API server: reads use RSC + RLS; writes use Server Actions validated with Zod. Privileged writes such as payment webhooks and tier upgrades use the service-role client or `security definer` SQL functions.
- **Sessions:** `@supabase/ssr` cookies, refreshed in `src/proxy.ts`. Next 16 renamed `middleware.ts` to `proxy.ts`.
- **Maps (M2):** MapLibre GL JS. The tile style URL comes from env and defaults to OpenFreeMap, which needs no key. GPX is parsed with `@tmcw/togeojson`, and the elevation chart uses Recharts.
- **Payments (M6):** `PaymentProvider` interface → `RazorpayProvider` (test mode). A `StripeProvider` stub is kept for later.
- **Email (M6):** `EmailSender` interface → Resend, or a console logger when no key is set.
- **Search:** Postgres full-text search through a generated `tsvector` column on `treks`.
- **i18n:** all UI strings live in `src/lib/i18n/en.ts` behind a tiny `t()` helper, with no i18n library. Each money row stores its own currency.
- **Money:** integers in minor units (`*_minor bigint`) + `currency char(3)`. Commission is stored in basis points (`commission_bps int`), never as a float.
- **Expansion:** `regions` is a tree (`country_code`, `parent_id`), so new states and countries need data changes only.

## Folder structure

```
trekkerz/
├─ PLAN.md  README.md  .env.example
├─ src/
│  ├─ app/
│  │  ├─ (site)/          public: /, /treks, /treks/[slug], /compare/[pair], /regions/[slug],
│  │  │                   /operators/[slug], /u/[handle], /next-trek, /offline,
│  │  │                   /terms, /privacy, /refunds, /contact
│  │  ├─ (auth)/          /login, /auth/callback, /auth/confirm
│  │  ├─ account/         profile, logbook, saved, bookings
│  │  ├─ contribute/      new trek + edit proposals (revisions)
│  │  ├─ book/[batchId]/  booking + payment
│  │  ├─ operator/        operator_admin dashboard
│  │  ├─ admin/           moderator/admin queues + metrics
│  │  ├─ api/             razorpay webhook, gear outbound-click redirect, health check
│  │  └─ sitemap.ts  robots.ts
│  ├─ components/ui/      shadcn primitives
│  ├─ components/<area>/  layout, trek, map, operator, booking, ...
│  ├─ lib/
│  │  ├─ supabase/        browser, server, proxy, admin (service-role) clients
│  │  ├─ auth/            getSession, requireUser, requireRole, tier helpers
│  │  ├─ validation/      Zod schemas, one per mutation
│  │  ├─ payments/        PaymentProvider + razorpay (+ stripe stub)
│  │  ├─ email/           EmailSender + resend/console
│  │  ├─ next-trek/       pure scorer (M7)
│  │  ├─ offline/         save-for-offline helpers (M10)
│  │  ├─ legal/           company details + legal page copy (M10)
│  │  ├─ i18n/            en.ts + t()
│  │  └─ money.ts
│  └─ proxy.ts
├─ supabase/
│  ├─ migrations/         SQL: extensions, schema, RLS, functions, triggers, storage buckets
│  └─ seed/               build-seed.mts (dev) + build-catalog.mts (production reference content),
│                         shared catalog.mts, data/*.mts
├─ public/                manifest, icons, sw.js (M10)
├─ tests/                unit/ (Vitest), integration/ (RLS against Supabase)
└─ e2e/                  Playwright specs, helpers and fixtures
```

## Data model

Changes from the brief are marked **(+)**. All tables use uuid PKs, `created_at`/`updated_at timestamptz` and RLS.

**Identity and trust**
- `profiles` (user_id PK→auth.users, **handle (+) unique**, display_name, home_city, bio, avatar_url, fitness_level 1-5, `tier` enum member|trekker|verified_trekker|trail_expert). A profile is created by a trigger on signup. Users cannot change their own `tier`; column-level grants block it.
- **`user_roles` (+)** (user_id, role enum operator_admin|moderator|admin, operator_id nullable). This keeps assigned staff roles separate from the earned tier. `operator_admin` requires `operator_id`.
- `trek_logs`, `certifications`: as in the brief. Moderators verify them, and the M3 tier rules read them.
- `audit_log` (actor_id, action, entity, entity_id, data jsonb). It is written by triggers and security-definer functions only.

**Treks**
- `regions` (country_code, name, slug, parent_id, **emergency_info jsonb (+)**, **default_currency (+)**). Emergency info feeds the safety block on every trek page.
- `treks`: as in the brief, plus **`search tsvector` (generated) (+)**, **`safety_notes` (+)** (trail experts), **`is_sample bool` (+)** (seed data is shown with a "sample data, verify before publishing" banner). `start_point geography(Point,4326)`, `route geography(LineString,4326)`.
- `trek_days`, `trek_revisions` (diff jsonb), `gpx_tracks`, `media`, `questions`, `answers`, `condition_reports`, `saved_treks`, `reports`: as in the brief.

**Operators and commerce**
- `operators` (+ **`operator_regions` join table (+)** instead of an array, **`sponsored bool` (+)**, which is only ever used for labels). `rating_cache` is maintained by a trigger from **verified reviews only**.
- `operator_safety`: as in the brief. All fields are nullable, and the UI renders null as "Not disclosed".
- `batches` (price_minor, currency, seats_total, seats_left, status).
- `bookings` (amount_minor, currency, commission_bps, **payment_mode deposit|full (+)**, **provider, provider_order_id, provider_payment_id (+)**, **trekker_details jsonb (+)**, payment_status, completion_status, completed_confirmed_by).
- `reviews`: `is_verified` is set by a trigger from a verified trek_log or completed booking and is never writable by users.
- `gear_items`, `trek_gear`, `gear_partners` (+ **location geography (+)** for "near start point"), **`gear_clicks` (+)** (M8 outbound tracking).

**Storage buckets:** `trek-media` (public read), `gpx` (public read), `evidence` (private: certificates and log evidence; readable by the owner and moderators).

**RLS summary:** the public can read published content. Owners write their own rows. Verified trekkers can insert revisions, GPX and media. Trail experts and moderators review. Operator admins write only their own operator, safety and batch rows and see only their operator's bookings. Payment status is written only by the server (webhook / service role).

## Routes (by milestone)

| Route | Who | M |
| --- | --- | --- |
| `/`, `/login`, `/auth/*`, `/account` | all / signed-in | 1 |
| `/treks`, `/treks/[slug]`, `/compare/[a-vs-b]`, `/regions/[slug]`, `sitemap.xml` | public | 2 |
| `/contribute/new`, `/treks/[slug]/edit`, `/admin/revisions`, `/admin/drafts/[id]`, `/admin/logs`, `/admin/certifications` | verified+ / trail expert, moderator | 3 |
| `/account/logbook`, `/u/[handle]`, `/u/[handle]/cv.pdf` | owner / public (shareable, `noindex`) | 4 |
| `/operators`, `/operators/[slug]`, `/operators/[slug]/review`, `/treks/[slug]/operators`, `/operator`, `/operator/register`, `/operator/[id]/{safety,batches}` | public / signed-in / operator_admin | 5 |
| `/book/[batchId]`, `/account/bookings`, `/account/bookings/[id]`, `/operator/[id]/bookings`, `/api/payments/razorpay/webhook` | signed-in / operator_admin / Razorpay | 6 |
| `/next-trek` | all | 7 |
| `/api/out/[partnerId]` | all | 8 |
| `/admin` (metrics), `/admin/reports`, `/admin/operators`, `/admin/users` | moderator / admin (users) | 9 |

## Decisions made during milestone 1

- **Versions:** Node 24, Next.js 16.5 with Cache Components and Partial Prefetching (the scaffold defaults). Pages that read the session render inside `<Suspense>`. The server Supabase client calls `await io()` so its token-expiry check never runs during a prerender.
- **Column names:** `operator_safety.guide_ratio` is stored as `trekkers_per_guide` (1:N). `reviews.text` is `reviews.body`, and `reviews.trekked_on` is filled from the log or booking.
- **Seeding:** the seed is built in TypeScript and generated as SQL. It is applied with the Supabase CLI (`db query`), so no Postgres driver dependency is needed. Test users are inserted into `auth.users` directly, so no emails are sent.
- **Column guards:** RLS controls which rows a user can touch. Guard triggers protect privileged columns (tier, verification, operator flags, ratings). Helper functions live in a `private` schema that the API does not expose.
- **Extra dependencies:** shadcn's own packages (`cn`, `shadcn`, `tw-animate-css`) beyond those listed above.

## Decisions made during milestone 2

- **Geometry for the browser:** PostgREST returns geography columns as WKB hex, so the `treks.start_lnglat` and `treks.route_geojson` computed fields (SQL functions) return GeoJSON instead.
- **Rendering:** trek, compare and region pages prerender from cached data (`'use cache'` + `generateStaticParams`). The slug is read inside `<Suspense>`, so client navigations reuse one shared App Shell (a skeleton). Trade-off: an unknown slug returns a `noindex` 404 page with HTTP 200 (a "soft 404", Next.js's documented streaming behaviour). The canonical redirect for compare pages (`b-vs-a` to `a-vs-b`) runs in `src/proxy.ts`, so it keeps a real 308.
- **Search:** Postgres full-text search on the `search` column plus a partial name match (`ilike`), merged. Filters run in memory over the cached trek list, which is fine for hundreds of treks. Move them into SQL if the catalogue grows past a few thousand.
- **Maps:** MapLibre v6 plus the OpenFreeMap style (no key; set `NEXT_PUBLIC_MAP_STYLE_URL` to change it). The worker is copied to `public/vendor/maplibre/` by `scripts/copy-maplibre-worker.mjs` (runs on postinstall and prebuild). The map and the Recharts profile load only when scrolled near, and with data saver on the map waits for a tap.
- **Elevation:** taken from the verified GPX track when there is one. Otherwise an "overnight altitude by day" chart is built from the itinerary, with a reference line at the trek's highest point.
- **Sample data and SEO:** treks flagged `is_sample` get `noindex` and stay out of the sitemap until verified (`isIndexable` in `src/lib/treks/seo.ts`).
- **Dependencies:** `@tmcw/togeojson` moved to milestone 3, where GPX uploads are actually parsed. Milestone 2 only displays stored GeoJSON. Added `react-is` (a Recharts peer dependency).
- **Performance:** first load is about 200 KB of compressed JS and 33 KB of HTML, with CLS 0 and LCP of about 1.0 to 1.4 s. Lighthouse performance could not be measured reliably on the development machine (load average 17+; even `/login` scored 68), so the formal ≥85 check stays in milestone 10.

## Decisions made during milestone 3

- **Who reviews what:** trail experts and moderators review trek edits and new trek pages. Only moderators and admins verify trek logs and certificates. Nobody can review their own contribution.
- **Applying edits:** approved revisions are applied by `public.review_revision`, a security definer function that copies whitelisted fields and replaces the day-by-day itinerary in one transaction. New trek pages are created as `draft` by `public.create_trek_draft` (verified trekkers only, at most 5 pending) and published or archived by `public.review_trek_draft`.
- **GPX:** parsed in the browser for an instant preview (`@tmcw/togeojson`), uploaded straight to the user's own folder in the `gpx` bucket (public URLs with unguessable paths), then downloaded and parsed again on the server (`@xmldom/xmldom`) before it is stored. Limits: 5 MB, up to 5,000 stored points, and the track must pass within 50 km of the trek's start. A track becomes public only when its revision is approved.
- **Tiers:** recomputed by triggers on `trek_logs` and `certifications`. One self-reported log makes you a Trekker. Three verified logs, or a verified Basic or Advanced Mountaineering Course certificate, make you a Verified Trekker. Trail Expert is granted by an admin (milestone 9), never automatically.
- **Edit conflicts:** each revision records the trek's `updated_at` when it was proposed; the review page warns when the trek has changed since.
- **Forms:** server actions echo the submitted values on validation errors. Native selects are keyed on that value so React remounts them with it.

## Decisions made during milestone 4

- **Evidence:** files go straight from the browser to the private `evidence` bucket under `<user id>/<uuid>.<ext>` (JPG, PNG, WebP, PDF or GPX, up to 10 MB). The server checks the file exists before saving, and a database trigger (`guard_evidence_path`) refuses records that point at someone else's folder, so nobody can submit another trekker's certificate. Moderators open files through 10-minute signed links.
- **Log states:** a log without evidence is `self` (self-reported). Adding evidence moves it to `pending` (a check constraint requires evidence or a booking for `pending`). Rejected logs can get new evidence and go back to `pending`. Verified logs are locked. Trips are limited to 90 days and must have started.
- **Stats:** treks logged, verified treks, days on trail (inclusive calendar days), regions and highest point. Rejected logs are ignored; self-reported ones count but are labelled everywhere.
- **Badges** reward contributions and verified experience only, never altitude: Pathfinder (new trek page), Trail editor (approved edit), Cartographer (verified GPX), Helpful guide (accepted answer), Trail reporter (3 condition reports), Three verified treks, and Course certified (verified BMC, AMC or WFR). Counts come from `public.contribution_counts`, a definer function that returns numbers only, because revisions are private.
- **Public profile** (`/u/[handle]`): shareable but `noindex`, since people did not sign up to appear in search results. Cached per handle and per user; logbook, profile and moderation actions invalidate it at once, and Q&A counts catch up within minutes.
- **Trek CV:** `pdf-lib` with the built-in Helvetica fonts (no font files, about 2 KB per page). Text is converted to WinAnsi; names in scripts Helvetica cannot draw (for example Devanagari) fall back to the handle. Long logbooks paginate with a repeated table header.

## Decisions made during milestone 5

- **Two operator flags:** `listed` (approved by staff to appear publicly) and `verified` (licence checked; required to take bookings). Self-registered operators start unlisted and unverified; a user can manage at most 3 operators and register one at a time while a registration is pending (`public.register_operator`). Only staff can change `listed`, `verified`, `sponsored` or the URL slug; only admins can change `commission_bps` (default 10%).
- **Booking methods (+):** each operator chooses `booking_method`: `website` (departures link through `/api/go/[operatorId]` to its own booking page or a departure's `booking_url`, with `ref=trekkerz` and UTM tags; clicks counted in `operator_clicks` like gear clicks), `contact` (default) or `trekkerz` (book and pay on Trekkerz, only while payments are on). A trigger on `bookings` refuses Trekkerz bookings for other operators, so Trekkerz never handles money for website or direct bookings. Operators also give a registered business name, address and customer care phone (shown publicly, Consumer Protection (E-Commerce) Rules 2020 rule 5) and accept the operator terms (`accept_operator_terms`, versioned); verification needs both, and a new registered name removes the badge (`20261218120000_operator_booking_method.sql`).
- **Ranking:** compare tables and the operators index use `rankOperators` (`src/lib/operators/disclosure.ts`): number of safety fields disclosed (an honest "No" counts), then the soonest open departure, then name. Its input type has no sponsorship or commission field, and a unit test proves toggling `sponsored` cannot change the order. Sponsored operators get a visible label.
- **Safety fields** are tri-state in the form (Yes / No / Not disclosed). Anything missing is rendered as "Not disclosed", never hidden.
- **Batches:** prices are entered in whole rupees and stored in paise. `seats_left` is derived by the `guard_batch` trigger (total minus seats already taken); operators cannot set it. Batches must start today or later, and trek, dates and currency are fixed once seats are booked. Cancelled and closed batches are hidden publicly.
- **Operator reviews:** a review counts toward an operator's rating only if the trekker completed a Trekkerz booking with that operator, or a moderator verified a trek log that names that operator (`trek_logs.operator_id`, chosen when logging). The moderation queue shows the claimed operator so moderators check the evidence matches. One review per trekker per operator per trek.

## Decisions made during milestone 6

- **Seat holds:** `public.create_booking` (security definer) locks the batch row, checks the operator is listed and verified and the batch is open and in the future, computes the price and deposit itself (20%, `private.deposit_bps()`, mirrored in `src/lib/booking/pricing.ts`), takes the seats and holds them for 15 minutes. A user can have at most 3 unpaid holds. Lapsed holds are released when that batch is next booked and every 5 minutes by a `pg_cron` job.
- **Payments:** a `PaymentProvider` choice in `src/lib/payments/config.ts`: Razorpay when `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` are set; otherwise, outside production only, a "test payment" button. With no keys in production, online booking is switched off rather than faked. Razorpay is called over REST with `fetch` (no SDK); Checkout's script loads only when the trekker presses Pay.
- **Confirming payment:** the Checkout success handler's signature (HMAC of `order_id|payment_id`) is verified on the server, then `confirm_booking_payment` runs with the secret key. The webhook (`payment.captured`, `order.paid`) does the same after checking `X-Razorpay-Signature` over the raw body, so bookings confirm even if the tab closes. Confirmation is idempotent and returns the booking only the first time, so emails go out once. A payment that arrives after its hold lapsed retakes the seats if available; otherwise the booking is flagged `needs_attention` for a refund.
- **Privileged functions:** `attach_payment_order`, `confirm_booking_payment` and `release_expired_holds` are executable by `service_role` only. `confirm_mock_payment` refuses unless `private.app_settings.mock_payments` is true, which only the seed sets. Admins may delete unpaid or test bookings (seats are returned); real paid bookings cannot be deleted.
- **Completion:** `set_booking_completion` lets the operator's admins (or staff) mark a paid booking completed or no-show once the trek has started, never their own booking. Completed creates (or verifies) the trekker's log with `evidence_type = 'booking'` and the operator, which updates their tier and makes their review of that operator verified. Staff can reset a mistaken mark.
- **Emails:** Resend REST API when `RESEND_API_KEY` and `EMAIL_FROM` are set, otherwise printed to the server log. Confirmation to the trekker (amounts, balance, cancellation policy, safety note) and a new-booking notice to the operator's contact email. Email failures never fail a booking.
- **Forms with controlled fields** (booking, logbook, review, batch) submit through `submitWithoutReset`, because React's automatic form reset after an action left controlled selects showing a stale value.

## Decisions made during milestone 7

- **Scorer:** one pure module, `src/lib/next-trek/score.ts` (no I/O, clock or randomness), exported as `ruleBasedRanker` behind the `NextTrekRanker` type so another ranker (for example an AI model) can replace it without touching the page.
- **Hard safety limits, never relaxed:** difficulty at most one level above the hardest trek done (from the logbook or the quiz, whichever is higher; a first-timer counts as ready for "easy"), with no step up when fitness is 1 or 2. Highest point at most 1,000 m above the highest point reached, and at most 4,000 m for anyone who has not been above 3,000 m. If fewer than 3 treks fit, fewer are shown, with an explanation.
- **Soft fit:** season (best month, or a shoulder month with a caution), budget (cheapest upcoming departure), days, preferences and not repeating a logged trek. Results are ordered by fewest mismatches, then score, then name; any mismatch is stated on the card.
- **Preferences** (lakes, meadows, snow, passes, summits, forests, villages, wildflowers) are inferred from trek names and summaries by keyword (`src/lib/next-trek/tags.ts`). Replace with curated tags when the catalogue grows.
- **Page:** a GET form, so answers live in the URL: results are shareable and work without JavaScript. Signed-in users start from their logbook (rejected logs ignored) and their profile fitness. Reasons are structured codes rendered by `reasonText`, so they translate with the rest of the strings.

## Decisions made during milestone 8

- **Partners near the start:** `public.gear_partners_for_trek` returns rental shops within 50 km (straight line, PostGIS `st_dwithin` on the trek's start point), nearest first, then online shops. Mountain roads make straight-line distances misleading, so the radius is small and the UI says "as the crow flies".
- **Outbound links** go to `/api/out/[partnerId]?trek=...`, which records the click and redirects (302, `no-store`, `noindex`) to the partner URL with `ref=<affiliate code>` and UTM tags. Only http(s) partner URLs are followed. Links carry `rel="sponsored nofollow noopener"`, robots.txt disallows `/api/`, and every partner list carries an affiliate disclosure.
- **Click tracking:** `public.record_gear_click` (callable by anyone, because clicks are anonymous) stores the partner, trek, signed-in user if any, and a daily-rotating salted SHA-256 of IP and user agent (`CLICK_HASH_SALT`), never the IP itself. One click per visitor, partner and trek counts per 30 minutes; crawlers and link-preview bots are skipped. Clicks are readable by staff only. Click counts are an engagement metric; affiliate payouts are reconciled with partners' own reports.

## Decisions made during milestone 9

- **Reports:** a Report button on trek pages, questions, answers, condition reports, operators, reviews and public profiles (it works in cached pages; the server action asks signed-out visitors to sign in). One open report per person per item. Moderators resolve, dismiss, or remove the content (questions, answers, condition reports and reviews), which closes every open report about it. A trigger records who closed a report and when, and reports cannot be edited.
- **Rate limits** are database triggers (`private.rate_limit`) on everything users post, per user per rolling day: questions 20, answers 50, condition reports 20, reports 20, trek logs 50, certificates 10, reviews 20, trek edits 30, saved treks 200. Staff and server-side functions are exempt. Auth emails are rate-limited by Supabase Auth itself.
- **Operators admin:** staff approve listing, verify licences and set the Sponsored label; admins also set commission (0 to 50%, stored as basis points, applies to new bookings). Paid bookings flagged for a refund are listed there too.
- **Users admin (admins only):** search by handle or name, set tiers (Trail Expert is only ever granted here), grant and remove staff roles. A trigger stops admins removing their own admin role.
- **Metrics:** `public.admin_metrics(days)` (staff only): sign-ups, paid and completed bookings, GMV and commission per currency (test-mode bookings excluded and counted separately), verified reviews and logs, operators listed and verified, gear clicks, and queue sizes.

## Decisions made during milestone 10

- **Offline:** a hand-written service worker (`public/sw.js`) instead of a plugin such as Serwist, because only one thing needs caching: the pages a trekker explicitly saves. Saving fetches the page and its GPX file, then stores them together with the build assets they reference, in a cache that deploys never clear. Navigations go to the network first, with a 4-second fallback to the saved copy or `/offline`. Next's `experimental.useOffline` additionally retries navigations and server actions when the connection drops. The worker registers in production builds only.
- **Security headers** are static (`next.config.ts`). The CSP has no nonces, because nonces force dynamic rendering and would undo the static trek pages; it allows inline scripts but restricts script, connect, frame and form targets to this site, Supabase, the map host and Razorpay. HSTS and `upgrade-insecure-requests` are sent only when `NEXT_PUBLIC_SITE_URL` is `https`, so `next start` on `http://localhost` keeps working.
- **Tests:** Playwright covers all five definition-of-done flows (the brief asked for 1, 2 and 4), plus an axe scan (WCAG 2.1 AA; fails on serious or critical) of public and signed-in pages, and an offline test against a production build. Specs use role-based locators: React briefly keeps a hidden copy of streamed content in the DOM, which CSS selectors can catch. Tests sign in through the development login and clean up through the same RLS rules users hit.
- **Accessibility fixes found by axe:** star ratings needed `role="img"` for their label, and the account menu's accessible name now contains its visible text.
- **Migrations replayed from scratch** (`supabase db reset` on the development project) to prove the edited migration files build the same schema: generated types were identical and the RLS suite passed. One new migration pins `search_path` on two constant functions, which clears the Supabase security advisor.
- **Production data:** `npm run db:catalog` loads only reference content (regions with emergency numbers, the trek pages, published, and the gear catalogue) into an empty database and refuses to run again, so it can never overwrite moderated edits. The development seed reuses the same builders (`supabase/seed/catalog.mts`) and adds test users, fictional operators, departures, partners and test payments. `db:catalog` marks the database as production (`private.app_settings.environment`), and `db:seed` refuses to run on a database with that mark, both in the script and inside the generated SQL.
- **Legal pages** (`/terms`, `/privacy`, `/refunds`, `/contact`) describe how the product actually handles data, payments and refunds. Company details are placeholders in `src/lib/legal/company.ts`, and the pages show a draft notice until they are filled in. They need a lawyer's review before launch; Razorpay requires them for activation.
- **Health check:** `/api/health` reads one row with the anonymous client (5-second timeout) and returns 200 or 503, never cached, for uptime monitors.
- **Lighthouse** (mobile, local production build): performance 90 to 94, accessibility 100, best practices 100. SEO is 100 except on sample trek pages, which are `noindex` on purpose.

## Decisions after launch

- **Online booking off:** with no payment provider in production, departures offer **Contact operator** (`departureCta` in `src/lib/booking/cta.ts`), leading to a "How to book" section on the operator page with their website and contact email. Operators are told at registration that the email is shown there. `/book/...` redirects to it, and `/book` is no longer in the proxy's sign-in list because the page signs people in itself when booking is on.
- **Account deletion:** self-serve, as the privacy policy and the app stores require. `public.delete_my_account(p_dry_run)` checks first (only admin, upcoming paid trek), then deletes unpaid bookings, scrubs and detaches paid ones (`bookings.user_id` is now nullable, `on delete set null`), drops unapproved GPX tracks and deletes the auth user. A transaction-local setting lets the admin-role guard allow the person's own admin role to go with their account. Private files are removed through the Storage API first, because Storage objects are not linked to users in the database. Verified with rolled-back SQL scenarios and an end-to-end UI run.
- **Email:** all email comes from `trekkerz.in` through Resend (Tokyo region, the nearest to India): sign-in codes from `noreply@` through Supabase's custom SMTP, booking emails from `bookings@` through the REST API. Each sender has its own sending-only key limited to the domain. DMARC starts at `p=none`; tighten it to `quarantine` after a few weeks of clean sending, as long as nothing else sends as `@trekkerz.in`. Click tracking stays off so sign-in links are never rewritten. Incoming mail: ImprovMX (free plan) forwards every `@trekkerz.in` address (catch-all `*` alias) to `trekkerz.app@gmail.com`. Its MX and SPF records sit on the root domain; Resend's are on `send.`, so the two don't overlap.
- **Onboarding and verification:** the licence field is required. Operators upload documents to a private `operator-documents` bucket (`<operator_id>/<file>`, readable by that operator's admins and staff only) and request verification once a tourism registration, a GST or business registration and a leader certificate are there. Staff tick a checklist (`operator_verification_checks`, with notes, who and when, audited); a trigger refuses `verified` without the licence, identity and leaders checks, refuses removing them from a verified company, and removes the badge (and the licence and identity checks) when the licence or name changes. Verifying locks the documents on file (`operator_documents.locked`); table and storage policies refuse deleting locked files, and new operators always start unverified. A review found the first storage delete policy compared the company name instead of the file path (an unqualified `name` inside a subquery); `20261215130000_onboarding_review_fixes.sql` fixed it, verified through the Storage API. Gear shops apply through `gear_partner_applications`; `approve_gear_partner_application` publishes the partner in one transaction and needs the registration and shop checks. Partners have an `active` flag instead of being deleted. Onboarding emails go to the support inbox and the business, sent inline like booking emails (`after()` is best-effort). Admin forms keep what was typed after a validation error. Tested with rolled-back SQL scenarios on production and a full UI run with temporary accounts, then cleaned up.

## Milestones

Each milestone ends with typecheck, lint and tests, then a git commit, a summary of what works and what is stubbed, and a pause for your OK.

1. ✅ **Foundation:** scaffold, design system and layout (mobile-first), Supabase clients and session proxy, **full schema + RLS + storage migrations**, email OTP + Google login, profile auto-creation and edit (Zod), tier/role guards with gated `/operator` and `/admin` placeholders, i18n strings, money helpers, and a seed script (2 regions, 12 treks, 4 operators + safety, 10 batches, 3 GPX, 20 gear items, 3 partners, one test user per role). Includes a dev-only password login, controlled by an env flag, so you can sign in as seeded test users.
2. ✅ **Trek Atlas:** listing + filters + FTS, detail page (map, elevation, itinerary, safety block, gear, Q&A, conditions), SSG/ISR, meta, JSON-LD, sitemap, A-vs-B pages.
3. ✅ **Contributions and verification:** revisions, GPX upload/preview, moderator queues, automatic tier upgrades.
4. ✅ **Logbook:** add past treks with evidence, stats, contribution badges, public profile, trek CV PDF (`pdf-lib`).
5. ✅ **Operators and Compare:** onboarding, safety disclosure, batches, per-trek compare table (ranking ignores payment).
6. ✅ **Booking:** Razorpay test checkout, webhook, confirmation email, operator bookings dashboard, mark completion → verifies the log and unlocks a verified review.
7. ✅ **Next Trek finder:** quiz + logbook → pure, tested rule-based scorer → 3 picks with reasons.
8. ✅ **Gear:** per-trek list, partners near the start point, affiliate links, click tracking.
9. ✅ **Admin:** queues, reports, operator verification, metrics (signups, bookings, GMV, commission, verified reviews).
10. ✅ **Launch hardening:** "save for offline" service worker, Lighthouse ≥85 mobile pass, accessibility pass, Playwright flows 1 to 5, security headers, health check, legal pages, production catalogue load, README deployment guide and production checklist. (The Vercel deploy itself needs your accounts: see README.)

## Dependencies (beyond the listed stack, for approval)

- M1: `@supabase/supabase-js`, `@supabase/ssr`, `supabase` (CLI, dev, for migrations), `zod`, shadcn/ui's own deps (`radix-ui`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`), `vitest`. Seed and scripts run with Node 24's built-in TypeScript support, so no `tsx` is needed.
- Later, asked at that milestone: `maplibre-gl`, `@tmcw/togeojson`, `recharts` (M2), a PDF library (M4), `razorpay` SDK or plain REST (M6), `resend` (M6), `@playwright/test` (M10).
- Added in M10: `@playwright/test` and `@axe-core/playwright` (dev only). Razorpay and Resend are called over REST, so neither SDK was added.
