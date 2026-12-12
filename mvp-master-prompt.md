# Trekkerz MVP: master build prompt

Paste everything below into Claude Code (or another coding agent) in an empty folder.

---

You are a senior full-stack engineer building the MVP of **Trekkerz**, a web platform that helps trekkers choose the right multi-day trek and the right trekking operator, backed by verified trekkers and transparent safety data, then book and gear up in one place. Launch region: Indian Himalaya (Uttarakhand and Himachal). Design everything so new regions and countries can be added later without schema changes.

## How to work
1. First, read this whole brief and write `PLAN.md`: architecture, data model, routes, and a milestone list. Stop and show me the plan before writing code.
2. Build in the milestones below. After each milestone: run type checks, lint and tests, commit with a clear message, and summarise what works and what is stubbed.
3. Ask before adding any paid service or a dependency not listed here.
4. Never put secrets in code. Use `.env.local` and provide `.env.example`.
5. Mobile-first: most users will be on phones with poor mountain connectivity.

## Tech stack
- Next.js (App Router) + TypeScript, Tailwind CSS, shadcn/ui
- Supabase: Postgres with PostGIS, Auth (email OTP and Google), Storage (photos, GPX, certificates), Row Level Security on every table
- Maps: MapLibre GL JS with OpenStreetMap-based tiles (configurable tile URL); GPX parsed with `@tmcw/togeojson`; elevation profile chart with Recharts
- Payments: Razorpay in test mode (deposit or full payment), behind a `PaymentProvider` interface so Stripe can be added for international users
- Email: Resend (or log to console in development)
- Search: Postgres full-text search to start
- Testing: Vitest for units, Playwright for 3 key flows
- Deploy target: Vercel + Supabase
- i18n-ready (English first; keep strings in one place), currency stored per row (INR first)

## Users and roles
- `member`: browse, save treks, ask questions, take the Next Trek quiz
- `trekker`: has logged at least one trek; reviews show as "self-reported"
- `verified_trekker`: 3+ verified treks or a mountaineering course; can create and edit trek pages, upload GPX, write verified reviews
- `trail_expert`: approves edits, writes safety notes
- `operator_admin`: manages one operator's profile, batches, safety disclosure and bookings
- `moderator` / `admin`: verification queue, edit approvals, reports

## Data model (Postgres; adjust names in PLAN.md)
- `profiles` (user_id, display_name, home_city, tier, bio, avatar_url, fitness_level, created_at)
- `regions` (id, country_code, name, slug, parent_id)
- `treks` (id, region_id, slug, name, summary, difficulty 1-5, max_altitude_m, distance_km, duration_days, best_months int[], start_point geography, route geography(LineString), permits_text, access_text, medical_help_text, network_text, status draft|published, created_by, updated_at)
- `trek_days` (trek_id, day_number, title, distance_km, start_alt_m, end_alt_m, description)
- `trek_revisions` (trek_id, editor_id, diff jsonb, status pending|approved|rejected, reviewer_id) — wiki-style edits with approval
- `gpx_tracks` (trek_id, uploader_id, storage_path, geojson, verified bool)
- `media` (trek_id, uploader_id, type photo|video_link, url, caption, taken_at, location)
- `gear_items` (id, name, category) and `trek_gear` (trek_id, gear_item_id, required bool, note)
- `gear_partners` (id, name, city, type rental|retail, url, affiliate_code)
- `operators` (id, name, slug, regions, website, licence_info, verified bool, rating_cache)
- `operator_safety` (operator_id, guide_ratio, max_batch_size, leader_certifications, carries_oxygen, carries_sat_phone, first_aid_level, insurance_included, cancellation_policy, updated_at) — any null field shows as "Not disclosed"
- `batches` (id, operator_id, trek_id, start_date, end_date, price, currency, seats_total, seats_left, status)
- `bookings` (id, batch_id, user_id, trekkers_count, amount, currency, commission_rate, payment_status, completion_status pending|completed|no_show, completed_confirmed_by)
- `trek_logs` (id, user_id, trek_id or custom_name, start_date, end_date, max_altitude_m, evidence_type gpx|certificate|booking|photo, evidence_path, verification_status self|pending|verified|rejected, verified_by)
- `certifications` (user_id, type BMC|AMC|WFR|other, issuer, year, file_path, verification_status)
- `reviews` (id, user_id, trek_id, operator_id, booking_id nullable, trek_log_id, rating_overall, rating_safety, rating_guides, rating_food, text, is_verified computed from a verified log or completed booking)
- `questions` and `answers` (trek_id, user_id, body, accepted)
- `condition_reports` (trek_id, user_id, date, snow, weather, trail_status, note)
- `saved_treks`, `reports` (content flagging), `audit_log`

## MVP features (in milestone order)
**M1. Foundation:** project setup, auth, profiles, roles, RLS, layout, design system, seed script.
**M2. Trek Atlas:** trek listing with filters (region, month, difficulty, duration, max altitude, budget), trek detail page (map with route, elevation profile, day-by-day itinerary, best months, permits, access, medical help, gear list, Q&A, condition reports). SEO: static generation, meta tags, JSON-LD, sitemap, and "Trek A vs Trek B" comparison pages.
**M3. Contributions and verification:** verified trekkers create and edit trek pages through revisions; GPX upload and preview; moderator queue for revisions, trek logs and certificates; tier upgrades applied automatically when rules are met.
**M4. Trekker Logbook:** add past treks with evidence, profile page showing treks, total days on trail, regions, highest altitude, badges for contributions; shareable public profile; downloadable "trek CV" PDF.
**M5. Operators and Compare:** operator onboarding, safety disclosure form, batches management, operator comparison table per trek (price, batch size, guide ratio, safety kit, cancellation, verified rating). Ranking must never depend on payment; sponsored items labelled.
**M6. Booking:** select batch, trekker details, Razorpay test payment, confirmation email, operator dashboard of bookings, operator marks completion (which verifies the trekker's log and unlocks a verified review).
**M7. Next Trek finder:** quiz (experience, fitness, budget, month, days, preferences) plus logbook history; rule-based scoring (difficulty step-up no more than one level, altitude step-up within safe limits, season fit, budget fit) with a plain-language reason for each suggestion. Keep the scorer in one pure, tested module so an AI ranker can replace it later.
**M8. Gear:** per-trek gear list with rental partners near the start point and affiliate links; track outbound clicks.
**M9. Admin:** moderation queues, reports, operator verification, basic metrics (signups, bookings, GMV, commission, verified reviews).

## Safety and trust rules (enforce in code)
- Never rank users by highest altitude. Leaderboards use contributions, verified treks and helpful answers.
- Show "Not disclosed" for missing operator safety fields; never hide them.
- Every review shows the trek date and the reviewer's tier; only verified reviews count toward the operator's rating.
- Every trek page shows a visible safety block: altitude sickness note, emergency numbers for the region, nearest medical facility, and a disclaimer that conditions change.

## Seed data
Create a seed script with 2 regions, 12 well-known Uttarakhand and Himachal treks (realistic but clearly marked "sample data, verify before publishing"), 4 sample operators with safety disclosures, 10 future batches, sample GPX for 3 treks, 20 gear items, 3 gear partners and test users for each role.

## Non-functional requirements
- Lighthouse mobile performance 85+ on trek pages; images optimised and lazy loaded
- Offline-friendly trek page: a "save for offline" button that caches the page and GPX with a service worker
- Accessible (WCAG AA), keyboard navigable
- All money as integers in minor units with a currency code
- Server-side validation with Zod on every mutation

## Definition of done for the MVP
1. A visitor can find a trek by month and difficulty, read its full page, compare operators and book a batch in test mode.
2. A user can log past treks, upload a certificate, get verified by a moderator and become a Verified Trekker.
3. A Verified Trekker can propose an edit with a GPX track; a moderator approves it and it appears on the page.
4. An operator can publish a safety disclosure and batches, see bookings and mark completions.
5. The Next Trek finder returns 3 suggestions with reasons.
6. Playwright tests cover flows 1, 2 and 4. README explains setup, environment variables and deployment.

Start by writing PLAN.md and waiting for my approval.
