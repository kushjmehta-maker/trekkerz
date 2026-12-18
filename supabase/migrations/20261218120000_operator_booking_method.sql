-- How trekkers book each operator, the business details a marketplace must show (Consumer
-- Protection (E-Commerce) Rules 2020, rule 5), and acceptance of the operator terms.
--
-- booking_method:
--   contact   trekkers contact the operator directly (the default)
--   website   "Book on the operator's website" sends trekkers to booking_url, or to a departure's
--             own link; each click is counted in operator_clicks
--   trekkerz  book and pay on Trekkerz, only while online payments are switched on

create type public.booking_method as enum ('contact', 'website', 'trekkerz');

alter table public.operators
  add column booking_method public.booking_method not null default 'contact',
  add column booking_url text check (booking_url ~ '^https://[^\s]+$' and char_length(booking_url) <= 500),
  add column legal_name text check (char_length(legal_name) between 2 and 200),
  add column business_address text check (char_length(business_address) between 10 and 500),
  add column contact_phone text check (contact_phone ~ '^\+?[0-9][0-9 ()-]{6,19}$'),
  add column terms_accepted_at timestamptz,
  add column terms_version text check (char_length(terms_version) between 1 and 20),
  add constraint operators_website_needs_url check (booking_method <> 'website' or booking_url is not null);

-- A departure can link to its own page on the operator's website.
alter table public.batches
  add column booking_url text check (booking_url ~ '^https://[^\s]+$' and char_length(booking_url) <= 500);

-- Operator admins edit their profile; only staff change listing, verification and promotion.
-- Verifying needs the required checks. Changing the licence, the company name or the registered
-- business name removes the Verified badge, because what staff checked no longer matches. Terms
-- acceptance is recorded only by accept_operator_terms / register_operator.
create or replace function private.guard_operator()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_system() then
    return new;
  end if;
  if (new.verified is distinct from old.verified
      or new.sponsored is distinct from old.sponsored
      or new.listed is distinct from old.listed
      or new.slug is distinct from old.slug
      or new.verified_at is distinct from old.verified_at
      or new.verification_requested_at is distinct from old.verification_requested_at)
     and not private.is_staff() then
    raise exception 'Only moderators can change verification, listing, sponsorship or the URL' using errcode = '42501';
  end if;
  if new.commission_bps is distinct from old.commission_bps and not private.is_admin() then
    raise exception 'Only admins can change commission' using errcode = '42501';
  end if;
  if new.rating_cache is distinct from old.rating_cache or new.rating_count is distinct from old.rating_count then
    raise exception 'Ratings are computed from verified reviews' using errcode = '42501';
  end if;
  if new.terms_accepted_at is distinct from old.terms_accepted_at or new.terms_version is distinct from old.terms_version then
    raise exception 'Accept the operator terms from your dashboard' using errcode = '42501';
  end if;

  if new.licence_info is distinct from old.licence_info
     or new.name is distinct from old.name
     or new.legal_name is distinct from old.legal_name then
    new.verified := false;
    new.verification_requested_at := null;
  end if;

  if new.verified and not old.verified and (
    select count(*) from public.operator_verification_checks c
    where c.operator_id = new.id and c.check_key = any (private.required_operator_checks())
  ) < cardinality(private.required_operator_checks()) then
    raise exception 'Tick the licence, business identity and trek leader checks before verifying' using errcode = '22023';
  end if;
  return new;
end;
$$;

-- A new registered business name voids the licence and identity checks too.
drop trigger void_operator_checks on public.operators;
create trigger void_operator_checks after update on public.operators
  for each row when (
    old.licence_info is distinct from new.licence_info
    or old.name is distinct from new.name
    or old.legal_name is distinct from new.legal_name
  )
  execute function private.void_operator_checks();

-- Where bookings go matters to trekkers: keep a record of who changed it and when.
create trigger audit_operator_booking after update on public.operators
  for each row when (
    old.booking_method is distinct from new.booking_method
    or old.booking_url is distinct from new.booking_url
    or old.legal_name is distinct from new.legal_name
  )
  execute function private.audit_change('booking_method', 'booking_url', 'legal_name');

-- Self-service sign-up, now with business details and terms acceptance. The new arguments have
-- defaults so a caller using the previous six arguments keeps working; the app requires them, and
-- request_operator_verification refuses an operator without them.
drop function public.register_operator(text, text, text, text, text, uuid[]);
create function public.register_operator(
  p_name text,
  p_description text,
  p_website text,
  p_licence_info text,
  p_contact_email text,
  p_region_ids uuid[],
  p_legal_name text default null,
  p_business_address text default null,
  p_contact_phone text default null,
  p_terms_version text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  base_slug text;
  candidate text;
  suffix integer := 1;
  new_id uuid;
begin
  if uid is null then
    raise exception 'Sign in to register an operator' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_licence_info, ''))) < 5 then
    raise exception 'Enter your licence or registration number and who issued it' using errcode = '22023';
  end if;
  if (select count(*) from public.user_roles r where r.user_id = uid and r.role = 'operator_admin') >= 3 then
    raise exception 'You can manage at most 3 operators. Contact us to add more.' using errcode = '22023';
  end if;
  if (select count(*) from public.operators o where o.id in (
        select r.operator_id from public.user_roles r where r.user_id = uid and r.role = 'operator_admin'
      ) and not o.listed) >= 1 then
    raise exception 'Your previous registration is still being reviewed.' using errcode = '22023';
  end if;
  if coalesce(array_length(p_region_ids, 1), 0) = 0
     or exists (select 1 from unnest(p_region_ids) rid where not exists (select 1 from public.regions g where g.id = rid)) then
    raise exception 'Choose at least one region' using errcode = '22023';
  end if;

  base_slug := left(trim(both '-' from regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', '-', 'g')), 60);
  base_slug := trim(both '-' from base_slug);
  if base_slug = '' then
    base_slug := 'operator';
  end if;
  candidate := base_slug;
  while exists (select 1 from public.operators o where o.slug = candidate) loop
    suffix := suffix + 1;
    candidate := base_slug || '-' || suffix;
  end loop;

  insert into public.operators (
    name, slug, description, website, licence_info, contact_email, legal_name, business_address, contact_phone,
    terms_accepted_at, terms_version
  )
  values (
    trim(p_name), candidate, nullif(trim(p_description), ''), nullif(trim(p_website), ''), trim(p_licence_info),
    nullif(trim(p_contact_email), ''), nullif(trim(p_legal_name), ''), nullif(trim(p_business_address), ''),
    nullif(trim(p_contact_phone), ''),
    case when nullif(trim(p_terms_version), '') is null then null else now() end, nullif(trim(p_terms_version), '')
  )
  returning id into new_id;

  insert into public.operator_safety (operator_id) values (new_id);
  insert into public.operator_regions (operator_id, region_id)
    select new_id, rid from (select distinct unnest(p_region_ids) as rid) r;
  insert into public.user_roles (user_id, role, operator_id, granted_by)
    values (uid, 'operator_admin', new_id, uid);

  return jsonb_build_object('id', new_id, 'slug', candidate);
end;
$$;

revoke all on function public.register_operator(text, text, text, text, text, uuid[], text, text, text, text) from public, anon;
grant execute on function public.register_operator(text, text, text, text, text, uuid[], text, text, text, text) to authenticated;

-- An operator admin accepts the operator terms (again, when a new version is published).
create function public.accept_operator_terms(p_operator_id uuid, p_terms_version text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  accepted timestamptz := now();
begin
  if not private.is_operator_admin(p_operator_id) then
    raise exception 'Only this company''s admins can accept the operator terms' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_terms_version, ''))) not between 1 and 20 then
    raise exception 'Unknown terms version' using errcode = '22023';
  end if;
  update public.operators
  set terms_accepted_at = accepted, terms_version = trim(p_terms_version)
  where id = p_operator_id;
  return accepted;
end;
$$;

revoke all on function public.accept_operator_terms(uuid, text) from public, anon;
grant execute on function public.accept_operator_terms(uuid, text) to authenticated;

-- Verification now also needs the registered business details and the operator terms.
create or replace function public.request_operator_verification(p_operator_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  op public.operators%rowtype;
  kinds text[];
begin
  if not private.is_operator_admin(p_operator_id) then
    raise exception 'Only this company''s admins can request verification' using errcode = '42501';
  end if;
  select * into op from public.operators o where o.id = p_operator_id for update;
  if op.verified then
    raise exception 'This company is already verified' using errcode = '22023';
  end if;
  if char_length(trim(coalesce(op.licence_info, ''))) < 5 then
    raise exception 'Add your licence or registration details to your profile first' using errcode = '22023';
  end if;
  if op.legal_name is null or op.business_address is null or op.contact_phone is null then
    raise exception 'Add your registered business name, address and customer care phone to your profile first'
      using errcode = '22023';
  end if;
  if op.terms_accepted_at is null then
    raise exception 'Accept the operator terms on your dashboard first' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct d.kind), '{}') into kinds
  from public.operator_documents d where d.operator_id = p_operator_id;
  if not 'tourism_registration' = any (kinds) then
    raise exception 'Upload your tourism registration certificate first' using errcode = '22023';
  end if;
  if not (kinds && array['gst', 'business_registration']) then
    raise exception 'Upload your GST or business registration certificate first' using errcode = '22023';
  end if;
  if not 'leader_certificate' = any (kinds) then
    raise exception 'Upload at least one trek leader certificate first' using errcode = '22023';
  end if;

  if op.verification_requested_at is not null and op.verification_requested_at > now() - interval '1 day' then
    return jsonb_build_object('requested_at', op.verification_requested_at, 'new', false);
  end if;
  update public.operators set verification_requested_at = now() where id = p_operator_id;
  return jsonb_build_object('requested_at', now(), 'new', true);
end;
$$;

-- Only operators that take bookings on Trekkerz can receive them; the others are booked on their
-- own website or by contacting them, and Trekkerz never handles that money.
create function private.guard_booking_method()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.batches b
    join public.operators o on o.id = b.operator_id
    where b.id = new.batch_id and o.booking_method = 'trekkerz'
  ) then
    raise exception 'This operator takes bookings directly, not through Trekkerz' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger guard_booking_method before insert on public.bookings
  for each row execute function private.guard_booking_method();

-- Clicks on "Book on the operator's website". Like gear clicks, they keep a salted, daily-rotating
-- hash of the visitor (never the IP), and only staff can read individual rows.
create table public.operator_clicks (
  id bigint generated always as identity primary key,
  operator_id uuid not null references public.operators (id) on delete cascade,
  batch_id uuid references public.batches (id) on delete set null,
  user_id uuid references public.profiles (user_id) on delete set null,
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
create index operator_clicks_dedupe_idx on public.operator_clicks (operator_id, visitor_hash, created_at desc);
create index operator_clicks_batch_id_idx on public.operator_clicks (batch_id);
create index operator_clicks_user_id_idx on public.operator_clicks (user_id);
create index operator_clicks_created_at_idx on public.operator_clicks (created_at);
alter table public.operator_clicks enable row level security;

create policy operator_clicks_select on public.operator_clicks for select to authenticated
  using ((select private.is_staff()));

-- Called by /api/go/[operatorId] before redirecting. One click per visitor, operator and departure
-- per 30 minutes. Returns whether the click was counted.
create function public.record_operator_click(p_operator_id uuid, p_visitor_hash text, p_batch_id uuid default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  batch uuid := p_batch_id;
begin
  if p_visitor_hash is null or p_visitor_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid visitor' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.operators o
    where o.id = p_operator_id and o.listed and o.booking_method = 'website'
  ) then
    return false;
  end if;
  if batch is not null and not exists (
    select 1 from public.batches b where b.id = batch and b.operator_id = p_operator_id
  ) then
    batch := null;
  end if;
  if exists (
    select 1 from public.operator_clicks c
    where c.operator_id = p_operator_id
      and c.visitor_hash = p_visitor_hash
      and c.batch_id is not distinct from batch
      and c.created_at > now() - interval '30 minutes'
  ) then
    return false;
  end if;

  insert into public.operator_clicks (operator_id, batch_id, user_id, visitor_hash)
  values (p_operator_id, batch, (select auth.uid()), p_visitor_hash);
  return true;
end;
$$;

revoke all on function public.record_operator_click(uuid, text, uuid) from public;
grant execute on function public.record_operator_click(uuid, text, uuid) to anon, authenticated;

-- Totals for the operator's dashboard (its own admins) and for staff. Visitors are counted per
-- day, because the visitor hash rotates daily.
create function public.operator_click_counts(p_operator_id uuid, p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 365));
  result jsonb;
begin
  if not (private.is_operator_admin(p_operator_id) or private.is_staff()) then
    raise exception 'Only this company''s admins and staff can see its clicks' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'days', days,
    'clicks', count(*) filter (where c.created_at >= since),
    'visitors', count(distinct c.visitor_hash) filter (where c.created_at >= since),
    'total', count(*)
  )
  into result
  from public.operator_clicks c
  where c.operator_id = p_operator_id;
  return result;
end;
$$;

revoke all on function public.operator_click_counts(uuid, integer) from public, anon;
grant execute on function public.operator_click_counts(uuid, integer) to authenticated;
