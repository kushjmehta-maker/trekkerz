-- Core tables. Money is stored as integer minor units plus an ISO 4217 currency code.

-- Regions form a tree (country > state > area) so new geographies need data, not schema changes.
create table public.regions (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.regions (id) on delete restrict,
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  default_currency char(3) not null default 'INR' check (default_currency ~ '^[A-Z]{3}$'),
  -- { "numbers": [{ "label": "...", "number": "..." }], "note": "..." }; shown in every trek safety block
  emergency_info jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index regions_parent_id_idx on public.regions (parent_id);

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 80),
  home_city text check (char_length(home_city) <= 80),
  bio text check (char_length(bio) <= 1000),
  avatar_url text check (char_length(avatar_url) <= 500),
  fitness_level smallint check (fitness_level between 1 and 5),
  tier public.user_tier not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.operators (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text check (char_length(description) <= 4000),
  website text check (char_length(website) <= 300),
  licence_info text check (char_length(licence_info) <= 1000),
  verified boolean not null default false,
  -- Only ever used to label paid placement; ranking must never read this column.
  sponsored boolean not null default false,
  -- Average of verified reviews only, maintained by trigger.
  rating_cache numeric(3, 2),
  rating_count integer not null default 0,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.operator_regions (
  operator_id uuid not null references public.operators (id) on delete cascade,
  region_id uuid not null references public.regions (id) on delete cascade,
  primary key (operator_id, region_id)
);
create index operator_regions_region_id_idx on public.operator_regions (region_id);

-- Staff roles are assigned; trekker tiers are earned and live on profiles.tier.
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  role public.staff_role not null,
  operator_id uuid references public.operators (id) on delete cascade,
  granted_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  constraint user_roles_operator_scope check ((role = 'operator_admin') = (operator_id is not null)),
  constraint user_roles_unique unique nulls not distinct (user_id, role, operator_id)
);
create index user_roles_operator_id_idx on public.user_roles (operator_id);
create index user_roles_granted_by_idx on public.user_roles (granted_by);

create table public.treks (
  id uuid primary key default gen_random_uuid(),
  region_id uuid not null references public.regions (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 120),
  summary text not null default '' check (char_length(summary) <= 2000),
  difficulty smallint not null check (difficulty between 1 and 5),
  max_altitude_m integer check (max_altitude_m between 0 and 8849),
  distance_km numeric(6, 1) check (distance_km > 0),
  duration_days smallint check (duration_days between 1 and 60),
  best_months smallint[] not null default '{}'
    check (best_months <@ '{1,2,3,4,5,6,7,8,9,10,11,12}'::smallint[]),
  start_point extensions.geography(Point, 4326),
  start_point_name text check (char_length(start_point_name) <= 120),
  route extensions.geography(LineString, 4326),
  permits_text text,
  access_text text,
  medical_help_text text,
  network_text text,
  safety_notes text,
  status public.trek_status not null default 'draft',
  is_sample boolean not null default false,
  created_by uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (
    setweight(to_tsvector('english'::regconfig, coalesce(name, '')), 'A')
    || setweight(to_tsvector('english'::regconfig, coalesce(summary, '')), 'B')
  ) stored
);
create index treks_region_id_idx on public.treks (region_id);
create index treks_status_idx on public.treks (status);
create index treks_created_by_idx on public.treks (created_by);
create index treks_search_idx on public.treks using gin (search);
create index treks_best_months_idx on public.treks using gin (best_months);
create index treks_start_point_idx on public.treks using gist (start_point);

create table public.trek_days (
  id uuid primary key default gen_random_uuid(),
  trek_id uuid not null references public.treks (id) on delete cascade,
  day_number smallint not null check (day_number between 1 and 60),
  title text not null check (char_length(title) between 2 and 160),
  distance_km numeric(5, 1) check (distance_km >= 0),
  start_alt_m integer check (start_alt_m between 0 and 8849),
  end_alt_m integer check (end_alt_m between 0 and 8849),
  description text check (char_length(description) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trek_id, day_number)
);

-- Wiki-style edits; a reviewer approves before the diff is applied to the trek.
create table public.trek_revisions (
  id uuid primary key default gen_random_uuid(),
  trek_id uuid not null references public.treks (id) on delete cascade,
  editor_id uuid not null references public.profiles (user_id) on delete cascade,
  diff jsonb not null,
  note text check (char_length(note) <= 500),
  status public.revision_status not null default 'pending',
  reviewer_id uuid references public.profiles (user_id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (char_length(review_note) <= 1000),
  created_at timestamptz not null default now()
);
create index trek_revisions_trek_id_idx on public.trek_revisions (trek_id);
create index trek_revisions_editor_id_idx on public.trek_revisions (editor_id);
create index trek_revisions_reviewer_id_idx on public.trek_revisions (reviewer_id);
create index trek_revisions_pending_idx on public.trek_revisions (created_at) where status = 'pending';

create table public.gpx_tracks (
  id uuid primary key default gen_random_uuid(),
  trek_id uuid not null references public.treks (id) on delete cascade,
  uploader_id uuid references public.profiles (user_id) on delete set null,
  storage_path text not null,
  geojson jsonb not null,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index gpx_tracks_trek_id_idx on public.gpx_tracks (trek_id);
create index gpx_tracks_uploader_id_idx on public.gpx_tracks (uploader_id);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  trek_id uuid not null references public.treks (id) on delete cascade,
  uploader_id uuid references public.profiles (user_id) on delete set null,
  type public.media_type not null,
  url text not null check (char_length(url) <= 500),
  caption text check (char_length(caption) <= 300),
  taken_at date,
  location extensions.geography(Point, 4326),
  created_at timestamptz not null default now()
);
create index media_trek_id_idx on public.media (trek_id);
create index media_uploader_id_idx on public.media (uploader_id);

create table public.gear_items (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 120),
  category text not null check (char_length(category) between 2 and 40),
  created_at timestamptz not null default now()
);

create table public.trek_gear (
  trek_id uuid not null references public.treks (id) on delete cascade,
  gear_item_id uuid not null references public.gear_items (id) on delete cascade,
  required boolean not null default true,
  note text check (char_length(note) <= 300),
  primary key (trek_id, gear_item_id)
);
create index trek_gear_gear_item_id_idx on public.trek_gear (gear_item_id);

create table public.gear_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  city text not null check (char_length(city) between 2 and 80),
  type public.gear_partner_type not null,
  url text not null check (char_length(url) <= 300),
  affiliate_code text check (char_length(affiliate_code) <= 120),
  region_id uuid references public.regions (id) on delete set null,
  location extensions.geography(Point, 4326),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gear_partners_region_id_idx on public.gear_partners (region_id);
create index gear_partners_location_idx on public.gear_partners using gist (location);

create table public.gear_clicks (
  id bigint generated always as identity primary key,
  partner_id uuid not null references public.gear_partners (id) on delete cascade,
  trek_id uuid references public.treks (id) on delete set null,
  user_id uuid references public.profiles (user_id) on delete set null,
  created_at timestamptz not null default now()
);
create index gear_clicks_partner_id_idx on public.gear_clicks (partner_id);
create index gear_clicks_trek_id_idx on public.gear_clicks (trek_id);
create index gear_clicks_user_id_idx on public.gear_clicks (user_id);

-- Every field is nullable on purpose: null renders as "Not disclosed" and is never hidden.
create table public.operator_safety (
  operator_id uuid primary key references public.operators (id) on delete cascade,
  trekkers_per_guide smallint check (trekkers_per_guide between 1 and 50),
  max_batch_size smallint check (max_batch_size between 1 and 200),
  leader_certifications text check (char_length(leader_certifications) <= 500),
  carries_oxygen boolean,
  carries_sat_phone boolean,
  first_aid_level text check (char_length(first_aid_level) <= 200),
  insurance_included boolean,
  cancellation_policy text check (char_length(cancellation_policy) <= 2000),
  updated_at timestamptz not null default now()
);

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  trek_id uuid not null references public.treks (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  price_minor bigint not null check (price_minor >= 0),
  currency char(3) not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  seats_total smallint not null check (seats_total > 0),
  seats_left smallint not null,
  status public.batch_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (seats_left between 0 and seats_total)
);
create index batches_trek_start_idx on public.batches (trek_id, start_date);
create index batches_operator_id_idx on public.batches (operator_id);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  user_id uuid not null references public.profiles (user_id) on delete restrict,
  trekkers_count smallint not null check (trekkers_count between 1 and 20),
  trekker_details jsonb not null default '[]'::jsonb,
  amount_minor bigint not null check (amount_minor >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  -- Commission in basis points (1000 = 10%), never a float.
  commission_bps integer not null check (commission_bps between 0 and 10000),
  payment_mode public.payment_mode not null default 'full',
  payment_status public.payment_status not null default 'pending',
  provider text check (char_length(provider) <= 40),
  provider_order_id text unique,
  provider_payment_id text,
  completion_status public.completion_status not null default 'pending',
  completed_confirmed_by uuid references public.profiles (user_id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bookings_batch_id_idx on public.bookings (batch_id);
create index bookings_user_id_idx on public.bookings (user_id);
create index bookings_completed_confirmed_by_idx on public.bookings (completed_confirmed_by);

create table public.trek_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  trek_id uuid references public.treks (id) on delete restrict,
  custom_name text check (char_length(custom_name) between 2 and 120),
  start_date date not null,
  end_date date not null,
  max_altitude_m integer check (max_altitude_m between 0 and 8849),
  evidence_type public.evidence_type,
  evidence_path text check (char_length(evidence_path) <= 500),
  booking_id uuid references public.bookings (id) on delete set null,
  verification_status public.verification_status not null default 'self',
  verified_by uuid references public.profiles (user_id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trek_logs_target check (trek_id is not null or custom_name is not null),
  check (end_date >= start_date)
);
create index trek_logs_user_id_idx on public.trek_logs (user_id);
create index trek_logs_trek_id_idx on public.trek_logs (trek_id);
create index trek_logs_booking_id_idx on public.trek_logs (booking_id);
create index trek_logs_verified_by_idx on public.trek_logs (verified_by);
create index trek_logs_pending_idx on public.trek_logs (created_at) where verification_status = 'pending';

create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  type public.cert_type not null,
  issuer text not null check (char_length(issuer) between 2 and 160),
  year smallint check (year between 1950 and 2100),
  file_path text check (char_length(file_path) <= 500),
  verification_status public.verification_status not null default 'pending'
    check (verification_status <> 'self'),
  verified_by uuid references public.profiles (user_id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index certifications_user_id_idx on public.certifications (user_id);
create index certifications_verified_by_idx on public.certifications (verified_by);
create index certifications_pending_idx on public.certifications (created_at) where verification_status = 'pending';

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  trek_id uuid not null references public.treks (id) on delete cascade,
  operator_id uuid references public.operators (id) on delete set null,
  booking_id uuid references public.bookings (id) on delete set null,
  trek_log_id uuid references public.trek_logs (id) on delete set null,
  trekked_on date,
  rating_overall smallint not null check (rating_overall between 1 and 5),
  rating_safety smallint check (rating_safety between 1 and 5),
  rating_guides smallint check (rating_guides between 1 and 5),
  rating_food smallint check (rating_food between 1 and 5),
  body text check (char_length(body) <= 5000),
  -- Set by trigger from a verified trek log or a completed booking; never user-writable.
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, booking_id),
  unique (user_id, trek_log_id)
);
create index reviews_trek_id_idx on public.reviews (trek_id);
create index reviews_operator_id_idx on public.reviews (operator_id);
create index reviews_booking_id_idx on public.reviews (booking_id);
create index reviews_trek_log_id_idx on public.reviews (trek_log_id);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  trek_id uuid not null references public.treks (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  body text not null check (char_length(body) between 5 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index questions_trek_id_idx on public.questions (trek_id);
create index questions_user_id_idx on public.questions (user_id);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  body text not null check (char_length(body) between 2 and 4000),
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index answers_question_id_idx on public.answers (question_id);
create index answers_user_id_idx on public.answers (user_id);

create table public.condition_reports (
  id uuid primary key default gen_random_uuid(),
  trek_id uuid not null references public.treks (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  observed_on date not null,
  snow text check (char_length(snow) <= 200),
  weather text check (char_length(weather) <= 200),
  trail_status text check (char_length(trail_status) <= 200),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now()
);
create index condition_reports_trek_observed_idx on public.condition_reports (trek_id, observed_on desc);
create index condition_reports_user_id_idx on public.condition_reports (user_id);

create table public.saved_treks (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  trek_id uuid not null references public.treks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, trek_id)
);
create index saved_treks_trek_id_idx on public.saved_treks (trek_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (user_id) on delete set null,
  entity_type text not null check (entity_type in (
    'trek', 'review', 'question', 'answer', 'media', 'condition_report', 'operator', 'profile'
  )),
  entity_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 1000),
  status public.report_status not null default 'open',
  resolved_by uuid references public.profiles (user_id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_reporter_id_idx on public.reports (reporter_id);
create index reports_resolved_by_idx on public.reports (resolved_by);
create index reports_open_idx on public.reports (created_at) where status = 'open';

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);

-- updated_at maintenance
do $$
declare
  t text;
begin
  foreach t in array array[
    'regions', 'profiles', 'operators', 'treks', 'trek_days', 'gear_partners', 'operator_safety',
    'batches', 'bookings', 'trek_logs', 'certifications', 'reviews', 'questions', 'answers'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()',
      t
    );
  end loop;
end;
$$;
