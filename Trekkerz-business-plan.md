# Trekkerz: Business plan, market research and MVP build prompt

Dec 12, 2026 · @Kush

## Verdict on the idea

The idea is worth pursuing, but only in a narrower form than "one-stop solution for everything trekking". The underlying problem is real. The claim that no platform focuses on treks is not, and a plan built on that claim will lose to AllTrails, Komoot and the big Indian operators.

**Where the idea is strong**

- **Neutral trust is missing.** Most detailed Himalayan trek information is written by operators who sell that trek, or by influencers paid by them. Nobody independent compares operators on safety record, batch size, guide ratios, cancellation terms and real reviews.
- **Multi-day treks are badly served by trail apps.** AllTrails, Komoot and Wikiloc are built for day hikes and GPS tracks. They do not handle permits, acclimatisation days, season windows, base-camp logistics or which operator runs a given trek.
- **A verified "trek logbook" is a real moat.** A trekker's history of completed treks, altitudes and certifications (Basic/Advanced Mountaineering Course, operator completion certificates) is useful to the trekker, to operators who screen for difficult treks, and to the recommendation engine. No one owns this record today.
- **"What should I do next?" is a strong hook.** A recommendation based on someone's actual history, fitness, budget, month and days available is something people search for constantly and get biased answers to.

**Where the idea is weak**

- **It is four businesses at once.** A content and map platform, a social community, a booking marketplace and a gear rental or commerce business each need different skills, capital and supply. Trying all four at launch will spread a small team too thin.
- **Content cold start.** Experienced trekkers have little reason to upload maps and guides to a new platform with no audience. You must seed the first 100 to 200 trek pages yourself or with paid contributors.
- **Low frequency.** A typical recreational trekker does one to three multi-day treks a year. A pure booking app gets opened rarely, so community and planning features must carry retention.
- **Altitude leaderboards can reward risk.** Ranking people by highest altitude invites unsafe behaviour and liability. Recognition should reward experience, safe completion and contribution, not raw height.
- **Verification is hard and costly.** Certificates can be faked, and GPS tracks can be borrowed. Verification has to be tiered and partly automated, or it will not scale.
- **Thin margins in India.** Indian Himalayan treks commonly sell for roughly ₹8,000 to ₹30,000 per person (assumption, to be checked against operator price lists below), so a 10 to 15% commission is about ₹1,000 to ₹4,000 per booking.

**What should change**

1. Position as the **independent, trusted guide and booking layer for multi-day treks**, not a general hiking app.
2. Start with **one region (Indian Himalaya)**, roughly 150 well-documented treks, then expand to Nepal and other trekking regions.
3. Make the **verified trekker profile and logbook** the core identity, and reward contribution and safe experience rather than altitude.
4. Earn money first from **operator bookings and gear affiliate links**. Run gear rental through partners rather than holding inventory.
5. Do not build your own mapping stack. Use OpenStreetMap-based tiles and GPX uploads.

*Assumptions in this document are marked. Figures from research are linked to their source in the next section.*

## Market research: who already serves trekkers

The space is crowded at both ends but empty in the middle. Global trail apps own GPS maps and day hikes; Indian operators own multi-day Himalayan bookings. Nobody sits between them as a neutral layer that compares treks and operators and keeps a trekker's verified history.

**Market size.** IMARC puts India's adventure tourism market at about USD 24.5 billion in 2026, growing roughly 16% a year to USD 97 billion by 2035 ([IMARC](https://www.imarcgroup.com/india-adventure-tourism-market)). Nepal received 1,158,459 foreign tourists in 2025 ([ekantipur](https://ekantipur.com/news/2026/01/02/en/more-than-1158-million-tourists-entered-nepal-in-2025-58-19.html)). Trekking is a subset of both; no reliable public figure isolates it (open question).

| Player | Type | Scale and price | What it does well | Gap for a Himalayan trekker |
| --- | --- | --- | --- | --- |
| [AllTrails](https://www.alltrails.com/press/alltrails-community-reaches-100-million-members) | Global trail app | 100M+ members, \~500k routes, 14 languages (Aug 2026); Peak tier $80/yr ([TechCrunch](https://techcrunch.com/2025/05/12/alltrails-debuts-a-80-year-membership-that-includes-ai-powered-smart-routes)) | Trail discovery, offline maps, reviews, conditions | Thin Himalayan coverage, no operators, permits or acclimatisation planning |
| [Komoot](https://www.businesswire.com/news/home/20250320568940/en) | Route planner | 45M users; bought by Bending Spoons in 2025 | Route planning for hiking and cycling, strong in Europe | Europe focus; post-acquisition price rises and layoffs ([BikeRadar](https://www.bikeradar.com/news/komoot-redesign-2025)) |
| Wikiloc | Community GPS tracks | Large, Spain and Latin America heavy (approximate, from memory) | User-uploaded tracks from experienced hikers | Raw GPX, little curation or trust signal |
| Outdooractive | Content + maps platform | European, works with tourism boards (approximate) | Official route data from destinations | Weak in Asia |
| Strava | Fitness social | Large global (approximate) | Activity logging, social proof, segments | Not a trek-planning tool; no trek pages |
| [Indiahikes](https://indiahikes.com/trek/kedarkantha) | Indian operator + content | Kedarkantha: ₹11,950 + 5% GST + ₹180 insurance, 6 days | Very deep trek pages, rental store, safety culture | Only shows its own treks; content serves its bookings |
| Trek The Himalayas | Indian operator | Large batch operator (approximate) | Wide trek catalogue, own [gear rental](https://trekthehimalayas.com/equipment-to-rent-for-trek) | Same bias: one operator's view |
| [Bikat Adventures](https://www.indianstartuptimes.com/startup-deep-dive/bikat-adventures-deep-dive/) | Indian operator | Founded 2010, batches capped at 15 | Graded progression, small groups | One operator; limited community |
| Thrillophilia, TrekPanda, Trodly | Activity marketplaces | Multi-category | Lists many operators | Treks are one category among hundreds; little trek-specific trust data |
| Himalayan Hikers, TrekUp India | Gear rental | City or base-camp rental | Jackets, shoes, poles on rent | Fragmented, no shared booking |
| REI, Decathlon | Gear retail | Global / India retail | Gear plus some guides and trips | Retail first, not a trek-planning platform |

**Gaps a regular trekker feels**

1. **No neutral operator comparison.** After nine trekkers died at Sahastra Tal in June 2024, reporting found the operator had three guides for 22 people and that trekking agencies face no regulator comparable to the IMF for expeditions ([ThePrint](https://theprint.in/ground-reports/indians-willing-to-bargain-lives-for-cheap-treks-trekking-companies-have-no-govt-oversight/2127749)). Trekkers cannot easily see guide ratios, safety equipment or incident history before booking.
2. **Information is biased.** The best trek pages belong to operators, and influencer content is often sponsored.
3. **No portable trekking record.** Completion certificates sit in email inboxes; operators ask for past-trek proof for harder treks but there is no shared, verifiable record.
4. **Planning is scattered.** Season, permits, transport, gear lists, fitness plans and rental are spread across many sites.
5. **"What next?" has no unbiased answer.** Recommendations come from whichever operator the trekker last booked with.

These five gaps define the product below.

## Refined concept: the trusted layer for multi-day treks

**One-line pitch.** Trekkerz helps trekkers pick the right trek and the right operator, backed by verified trekkers and transparent safety data, then book and gear up in one place.

**Core product pillars**

1. **Trek Atlas.** One canonical page per trek: route map (GPX on OpenStreetMap tiles), altitude profile, day-by-day itinerary, best months, difficulty grade, permits, access, nearest medical help, network coverage, gear list and fitness plan. Pages are written by verified trekkers and edited like a wiki, with a moderator sign-off.
2. **Operator Compare.** Every operator running a trek, side by side: price, batch size, guide-to-trekker ratio, leader certifications, safety kit (oxygen, satellite phone, first-aid level), cancellation policy and reviews only from trekkers whose completion is verified.
3. **Trekker Logbook.** A verified profile of completed treks, highest altitude, days on trail, courses (BMC/AMC and international equivalents) and first-aid certifications. It doubles as a "trek CV" operators can accept for harder treks.
4. **Next Trek finder.** Recommends treks from the logbook, fitness self-assessment, budget, month and days free, and explains why (for example "you have done two 4,000 m treks; this 4,800 m trek is a sensible step up").
5. **Gear.** A gear list per trek, linked to rental partners near the base town and affiliate purchase links.
6. **Community.** Trek-specific Q&A, recent trail-condition reports and trip-mate finding, attached to trek pages rather than a general feed.

**Segments**

| Segment | Who | What they get | What they give |
| --- | --- | --- | --- |
| Explorers (public) | First-time and occasional trekkers, mostly 22 to 40, urban | Browse treks, compare operators, book, rent gear, get "next trek" picks | Bookings, reviews after verified completion |
| Verified Trekkers | People with 3+ verified multi-day treks or a mountaineering course | Contributor rights, profile badge, revenue share on content, early access | Trek pages, GPX, condition reports, answers |
| Trail Experts | Trek leaders, mountaineering instructors, local guides | Expert badge, paid guide listings, leads | Authoritative review of trek pages and safety notes |
| Operators | Trekking companies | Listing, booking flow, lead dashboard, trust badges | Inventory, prices, safety disclosures, commission |
| Gear partners | Rental shops, brands, retailers | Targeted demand per trek and date | Rental stock, affiliate commission |

**Trust and verification model**

Trust is earned in tiers, so the system scales without manual checks on everyone.

| Tier | How it is earned | Unlocks |
| --- | --- | --- |
| 0. Member | Sign up with phone or email | Browse, save, ask questions |
| 1. Trekker | Log a trek with GPX or photos with location data, or a completion certificate | Reviews marked "self-reported" |
| 2. Verified Trekker | Operator-confirmed completion through the booking, or a certificate checked by a moderator, for 3+ treks | Edit trek pages, upload maps, verified reviews |
| 3. Trail Expert | Mountaineering course certificate plus an interview or reference from two experts | Approve edits, write safety notes, paid guide listing |

Rules that protect trust:

- Reviews count only from trekkers whose completion is verified; each review shows the trek date and the reviewer's tier.
- Operators pay commission, but ranking never depends on payment. Paid placement is labelled.
- Operators fill a standard safety disclosure; missing items show as "not disclosed", not hidden.
- Recognition rewards treks completed safely, days on trail, contributions and help given. Leaderboards show contribution and experience, not "highest altitude".
- An incident and complaint channel; repeated or serious issues put an operator under review.

## Monetization and unit economics

Booking commission is the main engine; gear affiliate, operator tools and a light subscription add margin. Every figure below is an **assumption** to test in the first 6 months, except where linked.

**Revenue streams, in launch order**

| Stream | How it works | Assumed rate | When |
| --- | --- | --- | --- |
| Booking commission | Trekker books an operator's batch through Trekkerz | 10 to 15% of trek fee, paid by the operator | MVP |
| Gear affiliate and rental referral | Links to rental partners and retailers per trek gear list | 8 to 15% of rental or purchase value | MVP |
| Operator Pro | Lead dashboard, review replies, analytics, verified-safety badge audit | ₹2,000 to ₹5,000 per month | Phase 2 |
| Trekkerz Plus (trekker subscription) | Offline maps, GPX downloads, logbook export and certificate, personalised plans | ₹799 to ₹1,499 per year | Phase 2 |
| Sponsored content and brand partnerships | Labelled brand-sponsored guides and gear tests | Per campaign | Phase 3 |
| International bookings | Nepal, Bhutan, then global treks | 10 to 15% of a higher fee (about USD 800 to 2,000) | Phase 3 |

**Unit economics for one Indian Himalayan booking (assumption)**

Average trek fee is set at ₹15,000, between Indiahikes' Kedarkantha fee of ₹11,950 ([Indiahikes](https://indiahikes.com/trek/kedarkantha)) and longer high-altitude treks.

| Line | Per booking (₹) | Note |
| --- | --- | --- |
| Commission at 10% | 1,500 | Operator pays; Trekkerz collects a deposit or the full fee |
| Gear affiliate (30% attach × ₹1,500 × 12%) | 54 | Rental is low value; purchase links earn more |
| Payment gateway (about 2% of ₹15,000) | −300 | Avoid by collecting only the commission as a deposit |
| GST on commission (18%, if registered) | Pass-through | Charged to the operator on the invoice |
| Support and refunds handling | −100 | Assumption |
| **Contribution before marketing** | **about 1,150 to 1,450** | Higher if only the deposit is collected |

Paid acquisition must stay below about ₹1,000 per first booking to make money on the first trek. Repeat bookings and organic search traffic carry the profit, which is why the Trek Atlas (SEO) and the logbook (retention) matter more than ads.

**Year-one scenario (assumption).** 3,000 bookings × ₹15,000 = ₹4.5 crore gross bookings, about ₹45 lakh commission, plus about ₹5 to 10 lakh from gear and early Operator Pro. That covers a lean team of 3 to 5 people in India, not a large one. The business becomes attractive at 25,000+ bookings a year with international treks added.

**Key ratios to track:** visitors to trek pages → compare clicks → bookings (target 1 to 2% of trek-page visitors), repeat booking rate within 18 months (target 25%+), share of traffic from search and community (target 60%+), and verified reviews per trek (target 20+).

## Launch region and go-to-market

**Launch in the Indian Himalaya (Uttarakhand and Himachal first), then Nepal.** India is where you are, the market is growing fast, operators are fragmented, and the trust gap is visible after Sahastra Tal. Global trail apps are weakest here, so you are not fighting AllTrails head-on.

| Option | For | Against | Verdict |
| --- | --- | --- | --- |
| Indian Himalaya | Home market, growing demand, hundreds of small operators, weak global competition | Low ticket size, price-sensitive buyers | **Launch here** |
| Nepal | Higher ticket, many international trekkers, close to India | Needs on-ground partners and permits knowledge | Phase 3 expansion |
| Europe / US | Rich market | AllTrails and Komoot dominate; no home advantage | Do not start here |
| Sahyadri / Western Ghats day treks | Huge weekend volume near Mumbai and Pune | Very low ticket; day hikes suit AllTrails | Content only, for top-of-funnel |

**Supply first: operators and contributors**

1. Sign 20 to 30 small and mid-size operators in Uttarakhand and Himachal before launch. Offer zero commission for the first 3 months in exchange for full safety disclosure.
2. Recruit 50 founding Verified Trekkers from trekking clubs, college mountaineering clubs and Instagram trekkers. Pay per trek page (for example ₹1,500 to ₹3,000 per finished page, assumption) plus a founding badge.
3. Seed 100 trek pages yourself before public launch: the 30 most-searched beginner and moderate treks first (Kedarkantha, Brahmatal, Hampta Pass, Valley of Flowers, Kuari Pass, Har Ki Dun and similar).

**Demand: trekkers**

1. **Search first.** Trek pages and "X vs Y" comparison pages target searches like "best winter trek for beginners" and "Kedarkantha vs Brahmatal".
2. **Next Trek quiz** as the shareable entry point on Instagram and WhatsApp.
3. **Trek logbook import:** let people add past treks from certificates, so the profile has value on day one.
4. **Community partnerships** with college clubs, running clubs and corporate trekking groups.
5. **Safety-led PR:** publish an annual "State of Trekking Safety" report from disclosed operator data.

**Expansion sequence:** Uttarakhand and Himachal → Ladakh, Sikkim, Kashmir → Nepal (Everest, Annapurna, Manaslu circuits) → Bhutan and Pakistan's northern areas where possible → Kilimanjaro, Patagonia, Peru and the Alps through international operators. In each new region, repeat the same playbook: seed pages, sign operators, recruit local Verified Trekkers.

## Phased roadmap

Each phase starts only when the gate before it is met, so money is spent after demand is proven. Month ranges and gate numbers are assumptions for a team of 2 to 5.

![Trekkerz roadmap: 4 phases, 3 gates](roadmap.png)

| Phase | Months | Focus | Gate to next phase |
| --- | --- | --- | --- |
| 0. Validate | 0 to 3 | Interview 30 trekkers and 15 operators; sign 20 for a free pilot; 30 trek pages and the Next Trek quiz on a no-code site; recruit 50 founding Verified Trekkers; run bookings by hand | 20 operators signed, 500 quiz takers, 50 hand-run bookings |
| 1. Launch the MVP | 3 to 9 | Uttarakhand and Himachal: 100 trek pages, Operator Compare, Logbook, online booking, gear links; commission starts after the free period | 1,000 bookings, 300 verified reviews, cost per first booking under ₹1,000 |
| 2. Grow in India | 9 to 18 | Ladakh, Sikkim, Kashmir; 300+ pages; Operator Pro, Trekkerz Plus, mobile app with offline maps; annual safety report | 10,000 bookings a year, 25% repeat rate, positive contribution margin |
| 3. Go international | 18 to 36 | Nepal first, then Kilimanjaro, Patagonia, Peru, Alps via partner operators; international payments and languages | |

Phase 0 can run with no custom code: a website builder, a form for the quiz and bookings handled over WhatsApp. The master prompt below builds Phase 1.

## Risks and mitigations

The biggest risks are a slow content cold start and liability if someone is hurt on a trek booked through the platform.

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| Content cold start | Empty trek pages mean no traffic and no contributors | Seed 100 pages yourself; pay founding contributors; import public-domain GPX and OSM data |
| Operators refuse to list or disclose | Without supply there is nothing to book | Start with small operators who need leads; zero commission at launch; show "not disclosed" fields publicly |
| Large operators build their own community | Indiahikes already has deep content and rentals | Stay neutral and multi-operator; they can list too, and you win on comparison |
| Liability for accidents | A death on a trek booked through Trekkerz is a legal and reputational crisis | Clear marketplace terms (operator is the service provider); require operator insurance and disclosures; lawyer review before launch |
| Fake certificates and reviews | Trust is the product | Tiered verification; reviews only after operator-confirmed completion; moderator audits |
| Seasonality | Himalayan treks cluster in a few windows; cash flow swings | Spread across winter treks, summer treks and Nepal autumn season; operator subscriptions for steady revenue |
| Low ticket size in India | Thin margin per booking | Push repeat bookings, Operator Pro and international treks |
| Gear rental operations | Inventory, cleaning and logistics are capital-heavy | Partner and refer; do not hold stock until demand is proven |
| Environmental damage from more traffic | Popular trails are already under pressure | Promote less-crowded alternatives; show permit caps; partner with clean-up programmes |
| Regulation changes | States may license trekking operators after accidents | Treat this as an opportunity: show each operator's licence status |

**Key assumptions to validate first**

- [ ] At least 20 operators will list and pay 10% commission after a free period.
- [ ] Trekkers will pay attention to safety and verified reviews when choosing an operator, not only price.
- [ ] 50 experienced trekkers will contribute pages for modest pay and recognition.
- [ ] Paid acquisition cost stays under ₹1,000 per first booking.
- [ ] Trekkers will log past treks to build a profile without being forced to.

## Master prompt for building the MVP

Paste the block below into Claude Code in an empty folder. It asks the agent to plan first, then build in nine milestones with tests. The same text is in the file mvp-master-prompt.md shared with this plan.

```markdown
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
```
