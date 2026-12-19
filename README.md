# Trekkerz

An independent guide and booking layer for multi-day treks: trek pages, transparent operator safety
data, verified trekker logbooks and reviews. The launch region is the Indian Himalaya (Uttarakhand and Himachal).

- Product brief: [mvp-master-prompt.md](./mvp-master-prompt.md) and [Trekkerz-business-plan.md](./Trekkerz-business-plan.md)
- Architecture, data model and milestones: [PLAN.md](./PLAN.md)

**Status:** all ten MVP milestones are built and tested (see [PLAN.md](./PLAN.md)). The live site, **https://trekkerz.in** (DNS on Vercel; `trekkerz-flame.vercel.app` and `www` redirect to it), runs on a production database with the 12 published trek pages (emergency numbers checked against the state disaster management authorities in December 2026). In development, the seed flags treks as **sample data**, and its operators, users and bookings are fictional. To launch, follow [Deployment](#deployment) and the [Production checklist](#production-checklist).

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) ·
Supabase (Postgres + PostGIS, Auth, Storage, RLS, pg_cron) · MapLibre GL + OpenFreeMap · Recharts · Zod · pdf-lib ·
Razorpay (REST) · Resend (REST) · Vitest · Playwright + axe

## Local setup

Prerequisites: Node 24 (`nvm use` reads `.nvmrc`) and a Supabase project. The free tier is enough.

```bash
nvm use                       # Node 24
npm install
cp .env.example .env.local    # then fill in the values (see below)
npm run db:migrate            # apply supabase/migrations to your project
npm run db:seed               # sample regions, treks, operators, batches, gear, GPX and test users
npm run dev                   # http://localhost:3000
```

### Environments

| | Development | Production |
| --- | --- | --- |
| Supabase project | `trekkerz-dev` (`psxmsrizbuqylhllgmme`, Tokyo) | `Trekkerz` (`pozwaoscippjajevjpvj`, Seoul) |
| Data | Sample treks, operators, departures and `@trekkerz.test` users from `db:seed`; test payments | Real users and operators only, starting from `db:catalog` |
| Used by | `npm run dev`, `npm run db:*`, `npm run test:db`, Vercel **preview** deployments | https://trekkerz.in (Vercel **production**) |
| Local settings | `.env.local` | `.env.prod.local` (owner only; Next.js never loads it), used by `npm run db:prod -- <task>` |

The two databases share their **schema**, never their **data**. The schema lives in
`supabase/migrations/`: a change is a new migration file, applied to development while you work
and, after its pull request merges, to production by the **Deploy database** workflow once the
owner approves it. Rows such as treks, operators, users and bookings are never copied in either
direction; content edits for the live site are made on https://trekkerz.in itself.

### Environment variables

| Variable | Where it comes from | Used by |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally; your domain in production | auth email links, metadata |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API Keys | app |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same page (`sb_publishable_...`) | app |
| `SUPABASE_SECRET_KEY` | same page (`sb_secret_...`); server-only, bypasses RLS | confirming Razorpay payments and the webhook; recording gear and "Book on website" clicks (without it, the links still work but clicks are not counted) |
| `SUPABASE_DB_URL` | Supabase > Connect > Direct connection of the **development** project. URL-encode the password (`@` becomes `%40`) | CLI scripts only |
| `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED`, `NEXT_PUBLIC_AUTH_APPLE_ENABLED` | `true` once that provider is configured (below) | login page |
| `DEV_LOGIN_ENABLED` | `true` to show one-click test logins in development | login page |
| `SEED_USER_PASSWORD` | any random string, 8+ characters | seed and dev login |
| `NEXT_PUBLIC_MAP_STYLE_URL` | optional MapLibre style JSON; defaults to OpenFreeMap (no key) | trek maps |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay Dashboard > Account & Settings > API Keys (test keys first) | payments; without them, dev uses a test button and production disables booking |
| `RAZORPAY_WEBHOOK_SECRET` | the secret you set when adding the webhook in Razorpay | `/api/payments/razorpay/webhook` |
| `CLICK_HASH_SALT` | any long random string (optional but recommended in production) | hashing visitors for gear click de-duplication |
| `RESEND_API_KEY`, `EMAIL_FROM` | resend.com API key and a sender on a verified domain | booking emails; without them emails are printed to the server log |

The direct database connection is IPv6-only on Supabase. If your network has no IPv6, use the
**Session pooler** connection string instead.

### Test accounts

`npm run db:seed` creates one user per role, all with the password in `SEED_USER_PASSWORD`:

| Email | Tier / role |
| --- | --- |
| `member@trekkerz.test` | Member |
| `trekker@trekkerz.test` | Trekker (1 self-reported and 1 pending log) |
| `verified@trekkerz.test` | Verified Trekker (3 verified logs) |
| `expert@trekkerz.test` | Trail Expert (verified BMC certificate) |
| `operator@trekkerz.test` | Operator admin for Ridgeline Trek Co. |
| `moderator@trekkerz.test` | Moderator |
| `admin@trekkerz.test` | Admin |

In development, the **Development sign-in** panel on `/login` signs you in as any of them with one
click. It never appears when `NODE_ENV=production`. These users are inserted directly into
`auth.users`, so no emails are sent. The seed can be re-run safely; it updates rows in place.

### Email sign-in (one-time code)

The app emails a code and a sign-in link through Supabase Auth. In the Supabase dashboard:

1. **Authentication > URL Configuration:** set Site URL to `http://localhost:3000` (your domain in
   production) and add `http://localhost:3000/**` to Redirect URLs.
2. **Authentication > Email Templates:** edit **Magic Link** and **Confirm signup** so they show the
   code and use a link that works across devices:

   ```html
   <h2>Sign in to Trekkerz</h2>
   <p>Your code: <strong>{{ .Token }}</strong></p>
   <p>Or <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/account">sign in on this device</a>.</p>
   ```

   Without this change the default template sends only a link. That link still works through
   `/auth/callback`, but only in the same browser that requested it.
3. Supabase's built-in email service only delivers to members of your Supabase organisation and is
   heavily rate-limited. Configure custom SMTP (for example Resend) before inviting real users.

### Google and Apple sign-in (optional)

The login page shows **Continue with Google** and **Continue with Apple** above the email code
when `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED` / `NEXT_PUBLIC_AUTH_APPLE_ENABLED` are `true`. Set them only
after the provider is enabled in Supabase > Authentication > Sign In / Providers, in each project
(development and production) that should show the button. The redirect URI to register with the
provider is `https://<project-ref>.supabase.co/auth/v1/callback`.

- **Google** (free): Google Cloud Console > APIs & Services > OAuth consent screen (External; app
  name Trekkerz; authorised domain `trekkerz.in`; privacy and terms links), then Credentials >
  Create OAuth client ID > Web application with the redirect URI above. Paste the client ID and
  secret into Supabase's Google provider.
- **Apple** (needs the paid Apple Developer Program): create an App ID with Sign in with Apple, a
  Services ID (its identifier is the client ID; add `<project-ref>.supabase.co` as a domain and the
  redirect URI above), and a Sign in with Apple key (.p8). Supabase turns the key into the client
  secret; Apple secrets expire after 6 months, so set a reminder to renew it.

If someone cancels at Google or Apple, they return to the login page with a message and can use
the email code instead.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run check` | Type check, lint and unit tests |
| `npm run test:db` | RLS integration tests against your Supabase project (run `db:seed` first) |
| `npm run test:e2e` | Playwright end-to-end and accessibility tests (see [Testing](#testing)) |
| `npm run build` | Production build |
| `npm run db:migrate` | Apply new files in `supabase/migrations` |
| `npm run db:catalog` | Load the reference content (regions, the 12 trek pages, gear catalogue) into an **empty** database, published, and mark it as production. For production; refuses to run once regions or treks exist. |
| `npm run db:seed` | Build `supabase/seed.sql`, apply it, and upload sample GPX and evidence files. **Development only**: it creates test users with a known password and enables test payments. It refuses to run on a database marked as production. |
| `npm run db:backup` | Save a JSON snapshot of every table and the list of stored files to `~/trekkerz-backups/<time>-utc/` (outside the repo, readable only by you; contains personal data). The schema itself is in `supabase/migrations`. |
| `npm run db:types` | Regenerate `src/lib/supabase/database.types.ts` from the live schema |
| `npm run db:advisors` | Supabase security and performance advisors |
| `npm run db:query -- "<sql>"` | Run one SQL statement against the database (wrap several in a `do $$ … $$` block) |
| `npm run db:trek -- <slug> --as <email>` | Import one seed trek and its GPX as a draft for a moderator to publish (see [Contributing trek data](#contributing-trek-data)); `npm run db:prod -- trek …` for production |
| `npm run db:prod -- <task>` | Run a task against **production** using `.env.prod.local` (owner only), e.g. `npm run db:prod -- backup` or `npm run db:prod -- advisors` |
| `npm run media:buran-ghati` | Rebuild the Buran Ghati story media and manifest from the raw files in `photos/buran-ghati/` (see [Trek stories](#trek-stories-photos-and-clips)) |

The `db:*` scripts target the development project in `.env.local`. To change the schema, add a
migration (`npx supabase migration new <name>`), then run `npm run db:migrate && npm run db:types`.

## Pages

| URL | What it shows |
| --- | --- |
| `/treks` | All treks with filters (search, region, month, difficulty, duration, altitude, budget). Filters live in the URL. |
| `/treks/[slug]` | Trek page: key facts, safety block, map, elevation profile, itinerary, access and permits, gear, conditions, Q&A, similar treks |
| `/compare/[a]-vs-[b]` | Two treks side by side, with plain-language differences. Slugs are alphabetical; the other order redirects. |
| `/regions/[slug]` | Treks in a region and its emergency numbers |
| `/sitemap.xml`, `/robots.txt` | Generated. Treks flagged as sample data (development seed) are `noindex` and left out of the sitemap. |
| `/treks/[slug]/edit` | Verified trekkers suggest an edit (facts, itinerary, network, permits, GPX upload with preview) |
| `/contribute/new` | Verified trekkers add a new trek page; it stays a draft until reviewed |
| `/account#contributions` | Your edits and new pages with their review status and reviewer note |
| `/account` (bottom) | Delete your account (type DELETE to confirm); afterwards `/goodbye` |
| `/admin` | Moderation overview: queue counts and metrics (sign-ups, bookings, GMV, commission, verified reviews, gear clicks) |
| `/admin/reports` | Content reports: resolve, dismiss, or remove the reported content |
| `/admin/operators` | Approve listing; open each company's documents, tick the verification checklist with notes, then verify; Sponsored label, commission (admins), bookings needing refunds |
| `/admin/partners` | Gear shop applications (approve with checks and a map location, or reject with a reason), and add, edit or hide gear partners |
| `/admin/users` | Admins: search users, set tiers (invite Trail Experts), grant or remove staff roles |
| `/admin/revisions`, `/admin/revisions/[id]`, `/admin/drafts/[id]` | Trail experts and moderators: review edits as a field-by-field diff, and publish or reject new pages |
| `/admin/logs`, `/admin/certifications` | Moderators: verify trek logs and certificates, with signed links to private evidence |
| `/account/logbook` | Your logbook: stats, add past treks with optional evidence, send self-reported treks for verification, certificates |
| `/u/[handle]` | Public profile: tier, stats, badges, contributions, verified certificates and trek history. Shareable, not indexed. |
| `/u/[handle]/cv.pdf` | Downloadable trek CV (PDF) |
| `/operators`, `/operators/[slug]` | Listed operators: registered business details, full safety disclosure ("Not disclosed" for gaps), departures with the operator's booking method, verified rating, reviews |
| `/operators/[slug]/review` | Review an operator from one of your logged treks |
| `/treks/[slug]/operators` | Compare table: operators side by side for one trek, ranked by safety disclosure then next departure (never by payment) |
| `/operator`, `/operator/register` | Operator dashboard: your operators, and self-service registration with licence details (reviewed by staff before listing) |
| `/operator/[id]`, `/operator/[id]/safety`, `/operator/[id]/batches` | Getting-started checklist, company profile, safety disclosure form, and batch management |
| `/operator/[id]/verification` | Upload verification documents (private), see what is still needed, and request verification |
| `/list-with-us` | For businesses: what trekking companies and gear shops get, the documents they need, and how verification works |
| `/partners/apply` | Gear rental shops and stores apply to be listed (sign-in required); shows the status of your applications |
| `/book/[batchId]` | Book a departure: trekkers, contact and emergency contact, deposit (20%) or full payment |
| `/account/bookings`, `/account/bookings/[id]` | Your bookings; pay within the 15-minute seat hold, cancel unpaid bookings |
| `/operator/[id]/bookings` | Operator: paid bookings with trekker contacts, commission, and completed / no-show buttons |
| `/api/payments/razorpay/webhook` | Razorpay webhook (`payment.captured`, `order.paid`) |
| `/api/out/[partnerId]` | Affiliate redirect to a gear partner; records the click (bots and repeat clicks are not counted) |
| `/api/go/[operatorId]?batch=` | "Book on website": redirect to the operator's booking page (or the departure's own link) with `ref=trekkerz` and UTM tags; records the click the same way. Departure links are audited and emailed to staff like the operator's own link |
| `/next-trek` | Next Trek finder: six questions (plus your logbook when signed in) give 3 suggestions with reasons, within safe difficulty and altitude limits |
| `/offline` | Treks saved for offline use; also shown when a page cannot load without a connection |
| `/terms`, `/privacy`, `/refunds`, `/operator-terms`, `/contact` | Legal pages and contact details (drafts: see the [Production checklist](#production-checklist)). Operators accept `/operator-terms` (version in `src/lib/legal/operator-terms-version.mts`; bump it when operators must accept a change) |
| `/api/health` | Health check for uptime monitors: `200 {"status":"ok"}` when the database answers, `503` when it does not |

## How it fits together

- `src/app`: routes. Signed-in UI reads cookies, so it renders inside `<Suspense>` and streams
  after a static shell (required by Cache Components).
- `src/proxy.ts`: refreshes the Supabase session on each request and redirects signed-out users
  away from `/account`, `/operator` and `/admin`.
- `src/lib/supabase`: `server.ts` (acts as the signed-in user), `public.ts` (anonymous, for
  `'use cache'` public reads), `client.ts` (browser).
- `src/lib/auth`: session helpers and pure role/tier rules. The UI uses these only to decide what to
  show. **The database enforces access** through RLS policies and guard triggers.
- `src/lib/data`: cached public reads (`'use cache'` with tags in `tags.ts`). Server actions call `updateTag` after writes.
- `src/lib/treks`: pure, unit-tested trek logic (filters, elevation profile, compare and related treks, JSON-LD).
- `src/lib/i18n/en.ts`: every user-facing string.
- `src/lib/money.ts`: integer minor units, a currency code, and commission in basis points.
- `src/lib/validation`: Zod schemas used by every server action.
- `supabase/migrations`: schema, helper functions (in a non-exposed `private` schema), triggers, RLS
  and storage buckets.

MapLibre v6 loads its web worker from a URL that breaks once bundled. `npm install` (postinstall) and
`npm run build` (prebuild) copy it to `public/vendor/maplibre/` (gitignored). If the map stays blank in
development, run `node scripts/copy-maplibre-worker.mjs`.

Trust rules already enforced in the database:

- Users cannot set their own tier.
- Only moderators can verify logs and certificates, never their own.
- Verified records are locked.
- `reviews.is_verified` is computed, never trusted from the client.
- Operator ratings count verified reviews only.
- Operators cannot verify or sponsor themselves.
- Privileged changes are written to `audit_log`.
- Trek edits and new pages go live only through the review functions (`review_revision`,
  `review_trek_draft`), which check the reviewer's role and refuse self-review.
- Tiers are recomputed by triggers when logs or certificates change: 1 log makes a Trekker;
  3 verified logs or a verified BMC/AMC certificate make a Verified Trekker.
- Everything users post is rate-limited per user per day by database triggers.
- Admins cannot remove their own admin role.

### Logbook and verification

1. Any signed-in user logs a past trek at `/account/logbook`. Without evidence it is **self-reported**.
2. Attaching a certificate, GPX track or photo (stored privately) sends it to `/admin/logs` as
   **pending**. Certificates (BMC, AMC, WFR) go to `/admin/certifications`.
3. A moderator verifies or rejects it. Tiers update automatically: 1 log makes a Trekker; 3 verified
   logs or a verified BMC/AMC make a Verified Trekker.
4. The public profile and trek CV show each trek's status, so self-reported treks are never passed
   off as verified.

Abandoned uploads (a file chosen but the form never submitted) stay in the `evidence` bucket. They
are private and harmless, but a periodic clean-up job is a good idea once usage grows.

### Operators

1. A company registers at `/operator/register` with its licence or registration details, its
   registered business name, address and customer care phone (shown on its page, as the Consumer
   Protection (E-Commerce) Rules 2020 require of a marketplace), and accepts the
   [operator terms](/operator-terms). It is **unlisted** until staff approve it and **unverified**
   until staff check its documents. See [Onboarding and verification](#onboarding-and-verification).
2. The operator fills in the safety disclosure (every blank shows as "Not disclosed" and lowers
   its position) and adds batches. Seats left are derived from Trekkerz bookings by the database.
3. The operator chooses **how trekkers book** (dashboard > Overview):
   - **On our website:** every departure shows **Book on website**, which goes through
     `/api/go/[operatorId]` to the operator's booking page (or a departure's own link) with
     `ref=trekkerz&utm_source=trekkerz&utm_medium=referral`. The operator's website handles
     availability and payment; Trekkerz never touches that money. Clicks are counted (once per
     visitor per half hour, bots excluded) and shown to the operator and staff.
   - **They contact us** (the default): **Contact operator** leads to the "How to book" section
     with the website, email and customer care phone.
   - **On Trekkerz** (offered only while online payments are on): book and pay on Trekkerz, for
     verified operators only. The database refuses Trekkerz bookings for operators that did not
     choose this.

   Changing the method or link of a listed company emails staff and is recorded in the audit log.
4. Trekkers compare operators per trek at `/treks/[slug]/operators`. Ranking ignores sponsorship
   and commission; sponsored operators are labelled.
5. Reviews count toward the rating only when backed by a completed booking or a moderator-verified
   log naming that operator. Operators cannot verify trekkers' logs themselves (that would let them
   inflate their own rating); for website bookings, trekkers upload evidence for moderators.

### Onboarding and verification

Send businesses to `/list-with-us`: it explains what they get, the documents needed and the steps.

**Trekking companies**

1. They register with their business details and accept the operator terms (staff get an email at
   the support address; the company gets its next steps). Companies that registered before the terms
   existed accept them from the profile form; **Request verification** needs the business details
   and accepted terms.
2. On the **Verification** tab they upload documents to a private bucket that only their own admins
   and staff can read: a state tourism registration certificate, a GST or company/LLP/Udyam
   registration, and trek leader certificates (insurance and cancellation policy are optional).
   **Request verification** stays disabled until those three are there, and emails staff once.
3. At `/admin/operators` staff open each document (10-minute signed links) and tick the
   checklist, noting what they saw: licence, business identity and trek leaders are required;
   insurance and track record are optional. Each tick records who checked and when, and the audit
   log keeps every change.
4. **Verified** cannot be ticked until the three required checks are saved, and a required check
   cannot be removed from a verified company. The database enforces both
   (`supabase/migrations/20261215120000_operator_onboarding.sql`), not just the screen.
5. Ticking **Listed** or **Verified** emails the company. If it later changes its licence details,
   name or registered business name, the badge is removed automatically, the licence and identity checks are cleared, and
   staff are emailed to check again. Verifying locks the documents on file: the company cannot delete
   them, even after losing the badge (staff can).

What to check: the certificate name matches the company; the GSTIN is active at
[gst.gov.in](https://services.gst.gov.in/services/searchtp) (or the company at mca.gov.in);
leaders hold a BMC/AMC (NIM, HMI, ABVIMAS or JIM&WS) and first-aid training (WFR or WAFA).
Ministry of Tourism approval or ATOAI membership is a bonus, not a requirement.

**Gear shops**

1. They apply at `/partners/apply` (one pending application at a time); staff and the applicant
   get emails. Contact details stay private to the applicant and staff.
2. At `/admin/partners` staff approve with the registration and shop checks ticked (required) and,
   for rental shops, a latitude and longitude so the shop appears within 50 km of trek starts. The
   partner is published and the applicant emailed. Rejecting emails the reason.
3. Partners can be edited or hidden later; hidden partners keep their click history but disappear
   from trek pages and their links stop redirecting.

### Booking and payments

Most operators are booked on their own website or by contact (see [Operators](#operators)); then
Trekkerz takes no payment. The steps below apply only to operators that chose **On Trekkerz**, and
only while online booking is on. **While online booking is off** (production without Razorpay
keys), those operators show **Contact operator** too, and `/book/...` links for any operator that
is not booked on Trekkerz redirect to its "How to book" section.

1. A trekker picks a departure from a verified operator and fills in trekkers, contact and an
   emergency contact. The database prices the booking and holds the seats for 15 minutes.
2. They pay the deposit (20%) or the full amount. With Razorpay keys set, Razorpay Checkout opens;
   in development without keys, a **Complete test payment** button stands in (refused in
   production and whenever the seed has not enabled test payments).
3. The payment is confirmed on the server (signature check) and by the webhook. The trekker and
   the operator get confirmation emails (printed to the server log without a Resend key).
4. After the trek starts, the operator marks the booking **Completed** or **No-show**. Completed
   adds a verified trek to the trekker's logbook and makes their review of that operator count.

To test Razorpay locally, set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (test mode) and
`SUPABASE_SECRET_KEY` in `.env.local`, then use Razorpay's test cards. The webhook needs a public
URL (for example a tunnel) and `RAZORPAY_WEBHOOK_SECRET`.

### Contributing trek data

1. A verified trekker opens a trek and taps **Suggest an edit**, or adds a new page from
   **Account > Contributions**.
2. A GPX file is parsed in the browser for a preview, uploaded to their private folder, and parsed
   again on the server (max 5 MB; it must pass within 50 km of the trek start).
3. A trail expert or moderator reviews the diff at `/admin/revisions` and approves or rejects it
   with a note. Approval updates the public trek page immediately (cache tags are invalidated).

### Trek stories (photos and clips)

A trek with its own footage gets a full-bleed hero, a "Walk it first" story reel, photo pins on the
route map and photos under each itinerary day. Other trek pages are unchanged.

- Raw photos and videos go in `photos/<slug>/` (gitignored; they keep GPS and camera metadata).
- `scripts/trek-media.mts` (run as `npm run media:<slug>`) picks the clip moments, reads GPS from
  EXIF and DJI per-frame telemetry, places photos without GPS along the route by time (marked
  approximate), strips all metadata, and writes web-sized WebP and H.264 files to
  `public/treks/<slug>/` plus a typed manifest in `src/content/trek-stories/<slug>.generated.ts`.
- `src/content/trek-stories/index.ts` adds chapter titles and the credit line, keyed by trek slug.
  The story shows only when a published trek with that slug exists.
- The media is served as static files from the Vercel CDN, so it ships with the deploy. Keep each
  story to about 15 MB.

A new trek page reaches production through the app (step 1 above, then a moderator publishes it);
the page name becomes the slug. In the seed, `catalog: false` keeps a trek in development data but
out of `db:catalog` until its content is checked.

A trek written in the seed can also be imported from the command line, with its GPX:

```bash
npm run db:prod -- trek buran-ghati --as someone@example.com          # production (owner only)
npm run db:trek -- buran-ghati --as verified@trekkerz.test            # try it on development first
npm run db:trek -- buran-ghati --as you@example.com --gpx path/to/track.gpx
```

- It creates the trek, itinerary and gear as a real (not sample) **draft** owned by the `--as`
  account, which must have signed in once. The GPX (default `supabase/seed/gpx/<slug>.gpx`) is
  checked like an upload, and stored using `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` from
  the env file (add both to `.env.prod.local` for production). It is attached unverified.
- A moderator other than that account publishes it at `/admin/drafts`, which also verifies the track.
- Running it again updates the same draft. It refuses if the slug belongs to any other trek, or once
  the draft is published; edit those in the app.
- The seed GPX files are generated from the seed route and marked as samples; pass `--gpx` with a
  recorded track when you have one.

### Deleting an account

Anyone can delete their account at the bottom of `/account` by typing DELETE. The server action
runs `public.delete_my_account` as a dry run first, so nothing changes when deletion is not
allowed: the only admin must appoint another admin first, and an upcoming paid trek must be
cancelled with the operator first. It then removes the person's private files (evidence and
unpublished GPX uploads, through the Storage API) and deletes the auth user, which cascades to the
profile, logbook, certificates, reviews, Q&A, condition reports, saved treks and pending edits.

Two things outlive the account: published trek edits and approved GPX tracks stay on the trek
pages without the person's name, and paid or refunded bookings stay for tax records, detached
from the account and stripped of phone numbers, emergency contacts and trekker details. Unpaid
bookings are deleted and their seats released.

### Saving treks for offline use

Phone signal is patchy on most treks, so every trek page has **Save for offline**. It stores the
page (itinerary, safety block, emergency numbers, gear list), its GPX file and the scripts and styles
the page needs in the browser's Cache Storage. `/offline` lists saved treks and lets you remove them.

- `public/sw.js` is a small hand-written service worker. Page navigations go to the network first;
  if there is no answer within 4 seconds they fall back to the saved copy, or to `/offline` for
  pages that were never saved. Build assets are served from the cache first.
- Saved treks survive deploys: they live in their own cache (`trekkerz-saved`), and the old build's
  assets they need are saved with them.
- Map tiles are not saved (they are large and licensed separately); the GPX file is.
- The worker registers only in production builds (or with `NEXT_PUBLIC_ENABLE_SW=true`), so it never
  interferes with hot reloading.

### Security

- **Access control lives in the database.** Row-level security on every table, guard triggers on
  sensitive columns (tiers, verification, operator flags, booking states), `security definer`
  functions for multi-step changes, and per-user daily rate limits. The UI only hides what a user
  cannot do anyway. `npm run test:db` checks these rules as each role.
- **Secrets stay on the server.** `SUPABASE_SECRET_KEY` is used only in `src/lib/supabase/admin.ts`
  (`server-only`), to confirm payments after Razorpay's signature has been checked and to record
  outbound clicks. The click functions accept calls only from that key, because the visitor hash
  is salted with `CLICK_HASH_SALT` on the server; a browser could otherwise send made-up hashes.
  `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` and `RESEND_API_KEY` are server-only too.
- **Headers** (`next.config.ts`): a Content Security Policy that allows scripts only from this site
  and Razorpay Checkout, and connections only to Supabase, the map tile host and Razorpay;
  `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and a
  permissions policy. With an `https://` `NEXT_PUBLIC_SITE_URL`, production also sends HSTS
  (two years, including subdomains) and `upgrade-insecure-requests`. The CSP has no nonces, because
  nonces would make every page dynamic; inline scripts are therefore allowed.
- Supabase's security advisor reports no issues (`npm run db:advisors`).

## Testing

| Command | What it covers | Needs |
| --- | --- | --- |
| `npm run check` | Type check, lint, and 171 unit tests (pricing, ranking, Next Trek scoring, GPX, offline, filters, validation…) | nothing |
| `npm run test:db` | 41 tests of RLS policies, triggers and functions, signed in as each seeded role | a seeded development database (never production) |
| `npm run test:e2e` | Playwright on a Pixel 7 viewport: the five definition-of-done flows, and an axe accessibility scan (WCAG 2.1 AA; fails on serious or critical issues) of public, member, operator and admin pages | a seeded database and `DEV_LOGIN_ENABLED=true` |

**On GitHub** (see [CONTRIBUTING.md](./CONTRIBUTING.md) for the branch and review workflow):

| Workflow | When | What |
| --- | --- | --- |
| **CI** (`ci.yml`) | every pull request and push to `main` | **Checks**: `npm run check`. **Database & build**: starts a throwaway Supabase in Docker, applies every migration, loads the seed, runs `npm run test:db`, checks `database.types.ts` is current, and runs `npm run build`. Both are required to merge. |
| **Deploy database** (`deploy-database.yml`) | a migration merges to `main` | Applies migrations to the development project, then to production after the owner approves the run (environment `production`). |
| **End-to-end tests** (`e2e.yml`) | on demand (Actions → Run workflow) | `npm run test:e2e` against a throwaway Supabase and `npm run dev` |
| **Uptime** (`uptime.yml`) | every 30 minutes (best effort) | Backup health check; UptimeRobot is the main monitor |

`main` is protected by a ruleset: changes arrive through pull requests with both CI checks passing,
the branch up to date and one approving review; history stays linear (squash merges) and the
branch cannot be force-pushed or deleted. The repository owner can bypass it in an emergency.

The end-to-end tests start `npm run dev` (or reuse one already running on port 3000), sign in with
the development test users, and undo their changes when they finish, so they can be re-run. The
first time, install the browser with `npx playwright install chromium`.

| Spec | Flow |
| --- | --- |
| `flow-1-find-and-book` | Filter treks by month and difficulty, read the page, compare operators, book and pay in test mode |
| `flow-2-logbook-verification` | Log a trek, upload a certificate, a moderator verifies it, the user becomes a Verified Trekker |
| `flow-3-edit-with-gpx` | A Verified Trekker suggests an edit with a GPX track; a moderator approves it and it is live |
| `flow-4-operator` | An operator updates the safety disclosure, adds a batch and marks a booking completed |
| `flow-5-next-trek` | The Next Trek finder returns three suggestions with reasons, within the safety limits |
| `accessibility` | axe scan of 16 public pages and 12 signed-in pages |
| `offline` | Save a trek, go offline, reopen it and its GPX; unsaved pages fall back to `/offline` |

The offline test needs a production build, because the service worker only registers there:

```bash
npm run build && npx next start -p 3100
E2E_BASE_URL=http://localhost:3100 E2E_PROD_BASE_URL=http://localhost:3100 npx playwright test offline accessibility
```

(Signed-in accessibility tests skip themselves against a production build, which has no dev login.)

**Lighthouse** (mobile, simulated slow 4G, local production build):

| Page | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| `/` | 94 | 100 | 100 | 100 |
| `/treks` | 92 | 100 | 100 | 100 |
| `/treks/kedarkantha` | 90 | 100 | 100 | 66* |

\*Sample treks are deliberately `noindex` until verified; a verified trek page scores 100.

## Deployment

Production runs on **Vercel** (the Next.js app) and a **separate Supabase project** (keep the current
one for development and previews). Allow about half a day, most of it waiting on Razorpay's account
activation.

### 1. Supabase (production project)

1. Create a new project. Pick the **Mumbai** region, close to Indian users, and the **Pro** plan:
   free projects pause after a week without traffic and have no daily backups.
2. Apply the schema and load the reference content (regions and their emergency numbers, the 12
   trek pages, the gear catalogue). Put the production `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_DB_URL` in `.env.prod.local` (ignored by
   git and never loaded by Next.js), then:

   ```bash
   npm run db:prod -- migrate     # all migrations, including the pg_cron job that releases seat holds
   npm run db:prod -- catalog     # reference content only: no users, operators, departures or test settings
   npm run db:prod -- advisors    # expect "No issues found"
   ```

   Later migrations reach production through the **Deploy database** workflow, which needs the
   production session-pooler URL as the `SUPABASE_DB_URL` secret of the `production` environment
   on GitHub (GitHub's runners cannot reach the IPv6-only direct connection).

   **Never run `npm run db:seed` against production.** It creates test users with a known password,
   fictional operators that could take bookings, and turns on test payments. `db:catalog` marks the
   database as production (`private.app_settings`: `environment` = `"production"`), and the seed
   refuses to run on a database with that mark.

   To turn an existing development project into production instead, delete the test users
   (`@trekkerz.test`), sample operators and gear partners, the seeded GPX tracks and bookings, and
   uploaded test files (through the Storage API), remove the `mock_payments` setting, and add the
   `environment` mark. Keep a separate development project for `db:seed`, `test:db` and
   `test:e2e`.
3. **Authentication > URL Configuration:** Site URL `https://<your-domain>`; Redirect URLs
   `https://<your-domain>/**`.
4. **Authentication > Email Templates:** update **Magic Link** and **Confirm signup** as in
   [Email sign-in](#email-sign-in-one-time-code).
5. **Authentication > Emails > SMTP Settings:** use Resend's SMTP (host `smtp.resend.com`, port 465, user
   `resend`, password = a Resend API key, sender on your verified domain). The built-in sender only
   reaches your own team.
6. Optional: Google and Apple sign-in, as described [above](#google-and-apple-sign-in-optional), with the production
   Supabase callback URL.
7. **Project Settings > API Keys:** copy the publishable key, and create a **secret key** for the
   server.

### 2. Resend (email)

1. Add your domain at resend.com in the region nearest your users (`ap-northeast-1`, Tokyo, for
   India) and create the DNS records it shows: DKIM (`resend._domainkey`) and the SPF/bounce records
   on the `send` subdomain. Add a DMARC record too (`_dmarc` TXT `v=DMARC1; p=none;`); Gmail and
   Yahoo expect one.
2. Keep **click and open tracking off**: click tracking rewrites links, including sign-in links.
3. Create one **Sending access** API key per consumer, limited to the domain: one for Supabase SMTP
   (step 1.5) and one for Vercel. Revoking one then leaves the other working. Delete any full-access
   key you used for setup.
4. Booking emails use `RESEND_API_KEY` and `EMAIL_FROM` (for example
   `Trekkerz <bookings@your-domain>`). Supabase Auth sends sign-in codes from the same domain through
   SMTP (for example `noreply@your-domain`).

### 3. Razorpay

1. Sign up with the business entity that will take payments and complete KYC. Razorpay checks the
   live website before activating payments: it must show Terms, Privacy, Cancellation and refund,
   and Contact pages with your business details (fill in `src/lib/legal/company.ts` first).
2. Start in **test mode**. Settings > API Keys: generate test keys. Settings > Webhooks: add
   `https://<your-domain>/api/payments/razorpay/webhook` with the events `payment.captured` and
   `order.paid`, and a secret you choose.
3. Make a test booking with a [test card](https://razorpay.com/docs/payments/payments/test-card-details/),
   then close the tab before the success screen on a second booking: the webhook should still
   confirm it.
4. When activated, generate **live** keys and add a **live-mode** webhook (test and live webhooks are
   separate), then swap the three Razorpay variables in Vercel and redeploy.

### 4. Vercel

1. Push this repository to GitHub (or GitLab/Bitbucket) and import it in Vercel. The defaults work:
   framework Next.js, `npm run build` (its `prebuild` step copies the MapLibre worker), Node 24 from
   `package.json`.
2. Set the **Function region** (Project Settings > Functions) to the region nearest your Supabase
   project, `bom1` (Mumbai) for a Mumbai project.
3. Add the environment variables for **Production**:

   | Variable | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | `https://<your-domain>` (must be `https` for HSTS) |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | production project |
   | `SUPABASE_SECRET_KEY` | production secret key (mark as Sensitive) |
   | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | test keys first, then live |
   | `RESEND_API_KEY`, `EMAIL_FROM` | from step 2 |
   | `CLICK_HASH_SALT` | a long random string (`openssl rand -hex 32`) |
   | `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED`, `NEXT_PUBLIC_AUTH_APPLE_ENABLED` | `true` only once that sign-in provider is set up |

   Do **not** set `DEV_LOGIN_ENABLED`, `SEED_USER_PASSWORD`, `SUPABASE_DB_URL` or
   `NEXT_PUBLIC_ENABLE_SW` in Vercel. `NEXT_PUBLIC_*` values are baked in at build time, and the
   security headers read the Supabase URL and site URL at build time too, so **redeploy after
   changing any of them**. For Preview deployments, add `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` again with the **Preview** target only and the
   development project's values (and Razorpay test keys, if any). Previews are production builds,
   so the one-click development sign-in is off there; sign in with an emailed link (Supabase's
   built-in sender only delivers to members of the Supabase organisation, a few emails per hour).
4. Add your domain (Project Settings > Domains). Vercel issues the certificate. Use the Pro plan:
   Hobby is for non-commercial use only.

### 5. After the first deploy

1. `https://<your-domain>/api/health` returns `{"status":"ok","database":"ok",…}`. Point an uptime
   monitor at it.
2. Sign in with your email (a code should arrive from your domain). Then make yourself an admin in
   the Supabase SQL editor:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'you@your-domain';
   ```

   From then on, grant moderator roles and Trail Expert tiers at `/admin/users`.
3. Operators register at `/operator/register` and upload their documents; approve, check and
   verify them at `/admin/operators` (see [Onboarding and verification](#onboarding-and-verification)).
   Only verified operators can take bookings.
4. Gear shops apply at `/partners/apply`; approve them, or add partners yourself, at `/admin/partners`.
5. Book a real departure end to end with Razorpay in test mode, and check both emails arrive.
6. Run Lighthouse against the live site, and submit `https://<your-domain>/sitemap.xml` in Google
   Search Console.

## Production checklist

**Accounts and keys**

- [ ] Supabase production project (Pro plan, Mumbai), migrated with `db:migrate` and loaded with `db:catalog`; advisors clean; `select * from cron.job` shows `release-expired-holds`.
- [x] Supabase Auth: site URL and redirect URLs on `https://trekkerz.in`, email templates, custom SMTP through Resend (`noreply@trekkerz.in`). Google sign-in is not set up yet.
- [x] Resend: `trekkerz.in` verified (Tokyo region; DKIM, SPF and DMARC records on Vercel DNS; tracking off); sending-only keys for Supabase SMTP and Vercel (`RESEND_API_KEY`, `EMAIL_FROM=Trekkerz <bookings@trekkerz.in>`).
- [ ] Razorpay: business account, KYC and website check done, test-mode webhook verified, then live keys and live webhook.
- [ ] Vercel: Pro plan, environment variables as above, Function region, custom domain on HTTPS.
- [ ] `DEV_LOGIN_ENABLED` and `SEED_USER_PASSWORD` are not set in Vercel, and `db:seed` was never run on production.
- [ ] First admin created; moderators invited.

**Content and data**

- [x] Trek pages published (`is_sample = false`) and regional emergency numbers checked against the state disaster management authorities (December 2026). Keep reviewing routes, altitudes, permits, medical help and network notes; trail experts can correct them through **Suggest an edit**. Route lines are approximate and say so on the map.
- [x] Onboarding ready: `/list-with-us` explains it; operators upload documents and request verification; staff verify against a checklist the database enforces; gear shops apply and are approved at `/admin/partners`; every step emails staff and the business.
- [ ] Real operators registered, documents checked, verified and listed; their safety disclosures filled in.
- [ ] Real gear partners approved with their map locations and affiliate codes.
- [ ] Sample GPX tracks are not loaded in production; add real, verified tracks through **Suggest an edit**.

**Legal and business** (take advice; these are not engineering decisions)

- [ ] Business details in `src/lib/legal/company.ts`: shown as **Trekkerz**, with no address and the grievance officer by role (`grievance@trekkerz.in`); Hyderabad jurisdiction; `support@`, `privacy@` and `grievance@trekkerz.in` forwarded by ImprovMX. India's e-commerce rules (Consumer Protection (E-Commerce) Rules 2020, rule 4) and Razorpay's website check expect the legal name, a business address and the grievance officer's name: set `legalName`, `address` and `grievanceOfficer` once Trekkerz is registered as a company, and before applying to Razorpay.
- [ ] Have a lawyer review the Terms, Privacy and Cancellation and refund pages (`src/lib/legal/content.ts`), including DPDP Act 2023 compliance and the 18+ age limit.
- [ ] Have a lawyer review the operator terms (`/operator-terms`). Operators booked on their own website or by contact need nothing more; before any operator takes bookings **On Trekkerz**, agree a written contract: commission (default 10%), cancellation terms, how and when you pay them their share. Payments land in your Razorpay account and payouts are manual today; consider Razorpay Route for automatic split settlements.
- [ ] Ask a chartered accountant about GST on commission, GST TCS and income-tax TDS (section 194-O) obligations for e-commerce operators, and invoicing.
- [ ] Decide who handles refunds: paid bookings flagged for a refund appear at `/admin/operators`; refunds are issued from the Razorpay dashboard.

**Operations**

- [x] Uptime monitor: UptimeRobot (free plan) checks `https://trekkerz.in/api/health` every 5 minutes and emails `trekkerz.app@gmail.com` when it goes down and when it recovers; because the endpoint reads the database, it also keeps the free Supabase project from pausing. `.github/workflows/uptime.yml` does the same check on a 30-minute schedule (and on demand under **Actions → Uptime → Run workflow**) and opens a GitHub issue on failure, but GitHub's scheduler has proved unreliable for this repository, so treat it as a backup.
- [ ] Vercel and Supabase usage alerts on.
- [ ] Backups: `npm run db:prod -- backup` saves a snapshot of production locally (run it before risky changes). Move to Supabase Pro for daily backups once real bookings are flowing (consider point-in-time recovery).
- [ ] Error monitoring: Vercel runtime logs to start with; add Sentry or similar when traffic grows.
- [ ] A periodic clean-up of abandoned evidence and GPX uploads (files chosen but never submitted). They are private and harmless, but they use storage.
- [ ] Re-run Lighthouse and `npm run test:e2e` before each significant release.
