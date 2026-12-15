-- Onboarding and verification: required licence details, private verification documents, a staff
-- checklist that gates the Verified badge, and gear-shop applications reviewed by staff.

-- Operators ------------------------------------------------------------------------------------

alter table public.operators
  add column verified_at timestamptz,
  add column verification_requested_at timestamptz;
update public.operators set verified_at = updated_at where verified;

-- Storage policies compare folder names as text, so a malformed folder never fails a uuid cast.
create function private.is_operator_admin_text(_operator_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role = 'operator_admin'
      and ur.operator_id::text = _operator_id
  );
$$;

-- Checks staff must tick before an operator can be marked verified.
create function private.required_operator_checks()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['licence', 'identity', 'leaders'];
$$;

-- What staff checked before verifying, with a note on what they saw (for example the GST number).
create table public.operator_verification_checks (
  operator_id uuid not null references public.operators (id) on delete cascade,
  check_key text not null check (check_key in ('licence', 'identity', 'leaders', 'insurance', 'track_record')),
  note text check (char_length(note) <= 500),
  checked_by uuid references auth.users (id) on delete set null,
  checked_at timestamptz not null default now(),
  primary key (operator_id, check_key)
);
create index operator_verification_checks_checked_by_idx on public.operator_verification_checks (checked_by);
alter table public.operator_verification_checks enable row level security;

create policy operator_checks_select on public.operator_verification_checks for select to authenticated
  using ((select private.is_staff()));
create policy operator_checks_insert on public.operator_verification_checks for insert to authenticated
  with check ((select private.is_staff()));
create policy operator_checks_update on public.operator_verification_checks for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy operator_checks_delete on public.operator_verification_checks for delete to authenticated
  using ((select private.is_staff()));

-- Stamps who checked what (kept when only re-saved), and stops a required check being removed from
-- a verified operator.
create function private.guard_operator_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if not private.is_system()
       and old.check_key = any (private.required_operator_checks())
       and exists (select 1 from public.operators o where o.id = old.operator_id and o.verified) then
      raise exception 'Remove the Verified badge before unticking a required check' using errcode = '22023';
    end if;
    return old;
  end if;
  if private.is_system() then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.note is not distinct from old.note then
    new.checked_by := old.checked_by;
    new.checked_at := old.checked_at;
  else
    new.checked_by := (select auth.uid());
    new.checked_at := now();
  end if;
  return new;
end;
$$;

create trigger guard_operator_check before insert or update or delete on public.operator_verification_checks
  for each row execute function private.guard_operator_check();
create trigger audit_operator_check after insert or update or delete on public.operator_verification_checks
  for each row execute function private.audit_change('check_key', 'note');

-- Operator admins edit their profile; only staff change listing, verification and promotion.
-- Verifying needs the required checks. Changing the licence or the company name removes the
-- Verified badge, because what staff checked no longer matches.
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

  if new.licence_info is distinct from old.licence_info or new.name is distinct from old.name then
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

create function private.stamp_operator_verified()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.verified and not old.verified then
    new.verified_at := now();
  elsif not new.verified then
    new.verified_at := null;
  end if;
  return new;
end;
$$;

-- Runs after guard_operator (triggers fire in name order) and on every update, because
-- guard_operator itself can clear `verified`.
create trigger stamp_verified_at before update on public.operators
  for each row execute function private.stamp_operator_verified();

-- A new licence or company name voids the licence and identity checks.
create function private.void_operator_checks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.operator_verification_checks c
  where c.operator_id = new.id and c.check_key in ('licence', 'identity');
  return null;
end;
$$;

create trigger void_operator_checks after update on public.operators
  for each row when (old.licence_info is distinct from new.licence_info or old.name is distinct from new.name)
  execute function private.void_operator_checks();

-- Self-service sign-up, now requiring licence or registration details.
create or replace function public.register_operator(
  p_name text,
  p_description text,
  p_website text,
  p_licence_info text,
  p_contact_email text,
  p_region_ids uuid[]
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

  insert into public.operators (name, slug, description, website, licence_info, contact_email)
  values (trim(p_name), candidate, nullif(trim(p_description), ''), nullif(trim(p_website), ''),
          trim(p_licence_info), nullif(trim(p_contact_email), ''))
  returning id into new_id;

  insert into public.operator_safety (operator_id) values (new_id);
  insert into public.operator_regions (operator_id, region_id)
    select new_id, rid from (select distinct unnest(p_region_ids) as rid) r;
  insert into public.user_roles (user_id, role, operator_id, granted_by)
    values (uid, 'operator_admin', new_id, uid);

  return jsonb_build_object('id', new_id, 'slug', candidate);
end;
$$;

-- Verification documents ----------------------------------------------------------------------

-- Files live in the private `operator-documents` bucket under <operator_id>/<file>. Only the
-- operator's admins and staff can see them.
create table public.operator_documents (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  kind text not null check (kind in (
    'tourism_registration', 'gst', 'business_registration', 'leader_certificate', 'first_aid', 'insurance', 'other'
  )),
  file_path text not null unique check (char_length(file_path) <= 300),
  file_name text not null check (char_length(file_name) between 1 and 200),
  uploaded_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index operator_documents_operator_id_idx on public.operator_documents (operator_id, created_at desc);
create index operator_documents_uploaded_by_idx on public.operator_documents (uploaded_by, created_at);
alter table public.operator_documents enable row level security;

create policy operator_documents_select on public.operator_documents for select to authenticated
  using ((select private.is_staff()) or (select private.is_operator_admin(operator_id)));
create policy operator_documents_insert on public.operator_documents for insert to authenticated
  with check ((select private.is_staff()) or (select private.is_operator_admin(operator_id)));
-- Documents behind a verification stay on file; operators can remove them only before that.
create policy operator_documents_delete on public.operator_documents for delete to authenticated
  using (
    (select private.is_staff())
    or (
      (select private.is_operator_admin(operator_id))
      and not exists (select 1 from public.operators o where o.id = operator_id and o.verified)
    )
  );

create function private.guard_operator_document()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_system() then
    return new;
  end if;
  new.uploaded_by := (select auth.uid());
  if split_part(new.file_path, '/', 1) <> new.operator_id::text or new.file_path like '%..%' then
    raise exception 'Documents must be stored in the operator''s folder' using errcode = '42501';
  end if;
  if (select count(*) from public.operator_documents d where d.operator_id = new.operator_id) >= 30 then
    raise exception 'You can keep at most 30 documents. Remove old ones first.' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger guard_operator_document before insert on public.operator_documents
  for each row execute function private.guard_operator_document();
create trigger rate_limit before insert on public.operator_documents
  for each row execute function private.rate_limit('uploaded_by', '40', '1 day');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('operator-documents', 'operator-documents', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy operator_documents_storage_select on storage.objects for select to authenticated
  using (
    bucket_id = 'operator-documents'
    and ((select private.is_staff()) or private.is_operator_admin_text((storage.foldername(name))[1]))
  );
create policy operator_documents_storage_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'operator-documents'
    and ((select private.is_staff()) or private.is_operator_admin_text((storage.foldername(name))[1]))
  );
create policy operator_documents_storage_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'operator-documents'
    and (
      (select private.is_staff())
      or (
        private.is_operator_admin_text((storage.foldername(name))[1])
        and not exists (
          select 1 from public.operators o where o.id::text = (storage.foldername(name))[1] and o.verified
        )
      )
    )
  );

-- An operator admin asks for verification once the documents behind each required check are
-- uploaded. Returns whether this is a new request (repeats within a day are ignored).
create function public.request_operator_verification(p_operator_id uuid)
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

revoke all on function public.request_operator_verification(uuid) from public, anon;
grant execute on function public.request_operator_verification(uuid) to authenticated;

-- Gear partners --------------------------------------------------------------------------------

-- Inactive partners stay on file (their clicks too) but are no longer shown or linked.
alter table public.gear_partners add column active boolean not null default true;

create or replace function public.gear_partners_for_trek(p_trek_id uuid, p_radius_km integer default 50)
returns table (id uuid, name text, city text, type public.gear_partner_type, distance_km numeric)
language sql
stable
set search_path = ''
as $$
  select
    p.id,
    p.name,
    p.city,
    p.type,
    case when p.location is null then null
      else round((extensions.st_distance(p.location, t.start_point) / 1000)::numeric, 1)
    end as distance_km
  from public.treks t
  join public.gear_partners p on (
    (
      p.location is not null
      and t.start_point is not null
      and extensions.st_dwithin(p.location, t.start_point, least(greatest(p_radius_km, 1), 300) * 1000.0)
    )
    or (p.location is null and p.type = 'retail')
  )
  where t.id = p_trek_id and t.status = 'published' and p.active
  order by p.location is null, distance_km nulls last, p.name
  limit 12;
$$;

create or replace function public.record_gear_click(p_partner_id uuid, p_visitor_hash text, p_trek_id uuid default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  trek uuid := p_trek_id;
begin
  if p_visitor_hash is null or p_visitor_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid visitor' using errcode = '22023';
  end if;
  if not exists (select 1 from public.gear_partners g where g.id = p_partner_id and g.active) then
    return false;
  end if;
  if trek is not null and not exists (select 1 from public.treks t where t.id = trek and t.status = 'published') then
    trek := null;
  end if;
  if exists (
    select 1 from public.gear_clicks c
    where c.partner_id = p_partner_id
      and c.visitor_hash = p_visitor_hash
      and c.trek_id is not distinct from trek
      and c.created_at > now() - interval '30 minutes'
  ) then
    return false;
  end if;

  insert into public.gear_clicks (partner_id, trek_id, user_id, visitor_hash)
  values (p_partner_id, trek, (select auth.uid()), p_visitor_hash);
  return true;
end;
$$;

-- Applications from rental shops and stores. Contact details stay private to the applicant and
-- staff; the public partner row is created only on approval.
create table public.gear_partner_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null default auth.uid(),
  name text not null check (char_length(name) between 2 and 120),
  city text not null check (char_length(city) between 2 and 80),
  type public.gear_partner_type not null,
  region_id uuid references public.regions (id) on delete set null,
  website text check (char_length(website) <= 300),
  maps_url text check (char_length(maps_url) <= 500),
  contact_name text not null check (char_length(contact_name) between 2 and 120),
  contact_email text not null check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 254),
  contact_phone text not null check (char_length(contact_phone) between 7 and 20),
  registration_info text not null check (char_length(registration_info) between 5 and 500),
  description text check (char_length(description) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  checks text[] not null default '{}' check (checks <@ array['registration', 'listing', 'shop', 'terms']),
  review_note text check (char_length(review_note) <= 1000),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  partner_id uuid references public.gear_partners (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gear_partner_applications_user_idx on public.gear_partner_applications (user_id, created_at);
create index gear_partner_applications_status_idx on public.gear_partner_applications (status, created_at desc);
create index gear_partner_applications_region_id_idx on public.gear_partner_applications (region_id);
create index gear_partner_applications_reviewed_by_idx on public.gear_partner_applications (reviewed_by);
create index gear_partner_applications_partner_id_idx on public.gear_partner_applications (partner_id);
alter table public.gear_partner_applications enable row level security;

create trigger set_updated_at before update on public.gear_partner_applications
  for each row execute function private.set_updated_at();

create policy partner_applications_select on public.gear_partner_applications for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy partner_applications_insert on public.gear_partner_applications for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy partner_applications_update on public.gear_partner_applications for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy partner_applications_delete on public.gear_partner_applications for delete to authenticated
  using ((select private.is_staff()));

-- New applications always start pending; approving needs the registration and shop checks and a
-- partner row.
create function private.guard_partner_application()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_system() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.user_id := (select auth.uid());
    new.status := 'pending';
    new.checks := '{}';
    new.review_note := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.partner_id := null;
    if exists (
      select 1 from public.gear_partner_applications a where a.user_id = new.user_id and a.status = 'pending'
    ) then
      raise exception 'Your previous application is still being reviewed.' using errcode = '22023';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if old.status <> 'pending' then
      raise exception 'This application has already been decided' using errcode = '22023';
    end if;
    if new.status = 'approved' and (
      not new.checks @> array['registration', 'shop'] or new.partner_id is null
    ) then
      raise exception 'Tick the registration and shop checks before approving' using errcode = '22023';
    end if;
    new.reviewed_by := (select auth.uid());
    new.reviewed_at := now();
  end if;
  return new;
end;
$$;

create trigger guard_partner_application before insert or update on public.gear_partner_applications
  for each row execute function private.guard_partner_application();
create trigger rate_limit before insert on public.gear_partner_applications
  for each row execute function private.rate_limit('user_id', '5', '1 day');
create trigger audit_partner_application after update of status on public.gear_partner_applications
  for each row when (old.status is distinct from new.status)
  execute function private.audit_change('status', 'checks', 'partner_id');

-- Approves an application and creates its public partner row in one step. Runs with the caller's
-- rights, so RLS keeps it to staff.
create function public.approve_gear_partner_application(
  p_application_id uuid,
  p_name text,
  p_city text,
  p_type public.gear_partner_type,
  p_url text,
  p_affiliate_code text,
  p_region_id uuid,
  p_lat double precision,
  p_lon double precision,
  p_checks text[],
  p_note text
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  app public.gear_partner_applications%rowtype;
  new_partner uuid;
begin
  if not private.is_staff() then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  select * into app from public.gear_partner_applications a where a.id = p_application_id for update;
  if app.id is null or app.status <> 'pending' then
    raise exception 'This application is not waiting for review' using errcode = '22023';
  end if;
  if (p_lat is null) <> (p_lon is null) or p_lat not between -90 and 90 or p_lon not between -180 and 180 then
    raise exception 'Enter both latitude and longitude, or neither' using errcode = '22023';
  end if;
  if p_type = 'rental' and p_lat is null then
    raise exception 'Rental shops need a location so they appear near trek starts' using errcode = '22023';
  end if;

  insert into public.gear_partners (name, city, type, url, affiliate_code, region_id, location)
  values (
    trim(p_name), trim(p_city), p_type, trim(p_url), nullif(trim(p_affiliate_code), ''), p_region_id,
    case when p_lat is null then null
      else extensions.st_setsrid(extensions.st_makepoint(p_lon, p_lat), 4326)::extensions.geography end
  )
  returning id into new_partner;

  update public.gear_partner_applications
  set status = 'approved', checks = coalesce(p_checks, '{}'), review_note = nullif(trim(p_note), ''), partner_id = new_partner
  where id = p_application_id;
  return new_partner;
end;
$$;

revoke all on function public.approve_gear_partner_application(uuid, text, text, public.gear_partner_type, text, text, uuid, double precision, double precision, text[], text) from public, anon;
grant execute on function public.approve_gear_partner_application(uuid, text, text, public.gear_partner_type, text, text, uuid, double precision, double precision, text[], text) to authenticated;

-- Admin overview: operators waiting for verification and gear-shop applications. ----------------

create or replace function public.admin_metrics(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  since timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 3650));
  result jsonb;
begin
  if not private.is_staff() then
    raise exception 'Staff only' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'days', least(greatest(p_days, 1), 3650),
    'signups', jsonb_build_object(
      'total', (select count(*) from public.profiles),
      'recent', (select count(*) from public.profiles where created_at >= since)
    ),
    'bookings', jsonb_build_object(
      'paid', (select count(*) from public.bookings where payment_status = 'paid'),
      'paid_recent', (select count(*) from public.bookings where payment_status = 'paid' and paid_at >= since),
      'completed', (select count(*) from public.bookings where completion_status = 'completed'),
      'needs_attention', (select count(*) from public.bookings where needs_attention)
    ),
    'money', coalesce((
      select jsonb_agg(jsonb_build_object(
        'currency', currency,
        'gmv_minor', gmv,
        'gmv_recent_minor', gmv_recent,
        'collected_minor', collected,
        'commission_minor', commission,
        'commission_recent_minor', commission_recent
      ) order by currency)
      from (
        select
          b.currency,
          sum(b.amount_minor) as gmv,
          sum(b.amount_minor) filter (where b.paid_at >= since) as gmv_recent,
          sum(b.payable_now_minor) as collected,
          sum(round(b.amount_minor * b.commission_bps / 10000.0)) as commission,
          sum(round(b.amount_minor * b.commission_bps / 10000.0)) filter (where b.paid_at >= since) as commission_recent
        from public.bookings b
        where b.payment_status = 'paid' and coalesce(b.provider, '') <> 'mock'
        group by b.currency
      ) m
    ), '[]'::jsonb),
    'test_bookings', (select count(*) from public.bookings where payment_status = 'paid' and provider = 'mock'),
    'reviews', jsonb_build_object(
      'verified', (select count(*) from public.reviews where is_verified),
      'total', (select count(*) from public.reviews)
    ),
    'logs', jsonb_build_object(
      'verified', (select count(*) from public.trek_logs where verification_status = 'verified'),
      'total', (select count(*) from public.trek_logs)
    ),
    'operators', jsonb_build_object(
      'listed', (select count(*) from public.operators where listed),
      'verified', (select count(*) from public.operators where verified),
      'awaiting', (select count(*) from public.operators where not listed),
      'verification_requested', (
        select count(*) from public.operators where verification_requested_at is not null and not verified
      )
    ),
    'gear_clicks', jsonb_build_object(
      'total', (select count(*) from public.gear_clicks),
      'recent', (select count(*) from public.gear_clicks where created_at >= since)
    ),
    'queues', jsonb_build_object(
      'revisions', (select count(*) from public.trek_revisions where status = 'pending'),
      'drafts', (select count(*) from public.treks where status = 'draft'),
      'logs', (select count(*) from public.trek_logs where verification_status = 'pending'),
      'certifications', (select count(*) from public.certifications where verification_status = 'pending'),
      'reports', (select count(*) from public.reports where status = 'open'),
      'partner_applications', (select count(*) from public.gear_partner_applications where status = 'pending')
    )
  ) into result;
  return result;
end;
$$;
