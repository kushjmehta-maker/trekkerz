# Trekkerz

An independent guide and booking layer for multi-day treks: trek pages, transparent operator safety
data, verified trekker logbooks and reviews. The launch region is the Indian Himalaya (Uttarakhand and Himachal).

- Product brief: [mvp-master-prompt.md](./mvp-master-prompt.md) and [Trekkerz-business-plan.md](./Trekkerz-business-plan.md)
- Architecture, data model and milestones: [PLAN.md](./PLAN.md)

**Status:** milestones 1 (foundation) and 2 (Trek Atlas) are done. All trek, operator and contact data is **sample data**; verify it before publishing.

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) ·
Supabase (Postgres + PostGIS, Auth, Storage, RLS) · MapLibre GL + OpenFreeMap · Recharts · Zod · Vitest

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

### Environment variables

| Variable | Where it comes from | Used by |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally; your domain in production | auth email links, metadata |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API Keys | app |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same page (`sb_publishable_...`) | app |
| `SUPABASE_SECRET_KEY` | same page (`sb_secret_...`); server-only, bypasses RLS | confirming Razorpay payments and the webhook |
| `SUPABASE_DB_URL` | Supabase > Connect > Direct connection. URL-encode the password (`@` becomes `%40`) | CLI scripts only |
| `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED` | `true` once Google is configured (below) | login page |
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

### Google sign-in (optional)

Create an OAuth client in Google Cloud. The authorised redirect URI is
`https://<project-ref>.supabase.co/auth/v1/callback`. Enable the Google provider in Supabase >
Authentication > Sign In / Providers with the client ID and secret, then set
`NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run check` | Type check, lint and unit tests |
| `npm run test:db` | RLS integration tests against your Supabase project (run `db:seed` first) |
| `npm run build` | Production build |
| `npm run db:migrate` | Apply new files in `supabase/migrations` |
| `npm run db:seed` | Build `supabase/seed.sql`, apply it, and upload sample GPX and evidence files. **Development only**: it creates test users with a known password and enables test payments. |
| `npm run db:types` | Regenerate `src/lib/supabase/database.types.ts` from the live schema |
| `npm run db:advisors` | Supabase security and performance advisors |
| `npm run db:query -- "<sql>"` | Run one SQL statement against the database (wrap several in a `do $$ … $$` block) |

To change the schema, add a migration (`npx supabase migration new <name>`), then run
`npm run db:migrate && npm run db:types`.

## Pages

| URL | What it shows |
| --- | --- |
| `/treks` | All treks with filters (search, region, month, difficulty, duration, altitude, budget). Filters live in the URL. |
| `/treks/[slug]` | Trek page: key facts, safety block, map, elevation profile, itinerary, access and permits, gear, conditions, Q&A, similar treks |
| `/compare/[a]-vs-[b]` | Two treks side by side, with plain-language differences. Slugs are alphabetical; the other order redirects. |
| `/regions/[slug]` | Treks in a region and its emergency numbers |
| `/sitemap.xml`, `/robots.txt` | Generated. Sample treks are `noindex` and left out of the sitemap. |
| `/treks/[slug]/edit` | Verified trekkers suggest an edit (facts, itinerary, network, permits, GPX upload with preview) |
| `/contribute/new` | Verified trekkers add a new trek page; it stays a draft until reviewed |
| `/account#contributions` | Your edits and new pages with their review status and reviewer note |
| `/admin` | Moderation overview: queue counts and metrics (sign-ups, bookings, GMV, commission, verified reviews, gear clicks) |
| `/admin/reports` | Content reports: resolve, dismiss, or remove the reported content |
| `/admin/operators` | Approve listing, verify licences, Sponsored label, commission (admins), bookings needing refunds |
| `/admin/users` | Admins: search users, set tiers (invite Trail Experts), grant or remove staff roles |
| `/admin/revisions`, `/admin/revisions/[id]`, `/admin/drafts/[id]` | Trail experts and moderators: review edits as a field-by-field diff, and publish or reject new pages |
| `/admin/logs`, `/admin/certifications` | Moderators: verify trek logs and certificates, with signed links to private evidence |
| `/account/logbook` | Your logbook: stats, add past treks with optional evidence, send self-reported treks for verification, certificates |
| `/u/[handle]` | Public profile: tier, stats, badges, contributions, verified certificates and trek history. Shareable, not indexed. |
| `/u/[handle]/cv.pdf` | Downloadable trek CV (PDF) |
| `/operators`, `/operators/[slug]` | Listed operators: full safety disclosure ("Not disclosed" for gaps), departures, verified rating, reviews |
| `/operators/[slug]/review` | Review an operator from one of your logged treks |
| `/treks/[slug]/operators` | Compare table: operators side by side for one trek, ranked by safety disclosure then next departure (never by payment) |
| `/operator`, `/operator/register` | Operator dashboard: your operators, and self-service registration (reviewed by staff before listing) |
| `/operator/[id]`, `/operator/[id]/safety`, `/operator/[id]/batches` | Company profile, safety disclosure form, and batch management |
| `/book/[batchId]` | Book a departure: trekkers, contact and emergency contact, deposit (20%) or full payment |
| `/account/bookings`, `/account/bookings/[id]` | Your bookings; pay within the 15-minute seat hold, cancel unpaid bookings |
| `/operator/[id]/bookings` | Operator: paid bookings with trekker contacts, commission, and completed / no-show buttons |
| `/api/payments/razorpay/webhook` | Razorpay webhook (`payment.captured`, `order.paid`) |
| `/api/out/[partnerId]` | Affiliate redirect to a gear partner; records the click (bots and repeat clicks are not counted) |
| `/next-trek` | Next Trek finder: six questions (plus your logbook when signed in) give 3 suggestions with reasons, within safe difficulty and altitude limits |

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

1. A company registers at `/operator/register`. It is **unlisted** until staff approve it and
   **unverified** until staff check its licence; only verified operators can take bookings.
2. The operator fills in the safety disclosure (every blank shows as "Not disclosed" and lowers
   its position) and adds batches. Seats left are derived from bookings by the database.
3. Trekkers compare operators per trek at `/treks/[slug]/operators`. Ranking ignores sponsorship
   and commission; sponsored operators are labelled.
4. Reviews count toward the rating only when backed by a completed booking or a moderator-verified
   log naming that operator.

### Booking and payments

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

## Deployment

The target is Vercel + Supabase, covered in milestone 10. Set the same environment variables in
Vercel, except `SUPABASE_DB_URL`, `DEV_LOGIN_ENABLED` and `SEED_USER_PASSWORD`, which are only used
locally.
