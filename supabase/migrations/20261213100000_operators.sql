-- Milestone 5: operator onboarding, listing approval, batch rules and operator-specific reviews.

-- `listed`: approved by staff to appear publicly (new sign-ups wait for review).
-- `verified`: licence and documents checked; required to take bookings (milestone 6).
alter table public.operators
  add column listed boolean not null default false,
  add column commission_bps integer not null default 1000 check (commission_bps between 0 and 5000),
  add column contact_email text check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 254);

-- Operators that existed before this migration were added by staff.
update public.operators set listed = true;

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
      or new.slug is distinct from old.slug)
     and not private.is_staff() then
    raise exception 'Only moderators can change verification, listing, sponsorship or the URL' using errcode = '42501';
  end if;
  if new.commission_bps is distinct from old.commission_bps and not private.is_admin() then
    raise exception 'Only admins can change commission' using errcode = '42501';
  end if;
  if new.rating_cache is distinct from old.rating_cache or new.rating_count is distinct from old.rating_count then
    raise exception 'Ratings are computed from verified reviews' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger audit_operator_flags on public.operators;
create trigger audit_operator_flags after update of verified, sponsored, listed, commission_bps on public.operators
  for each row when (
    old.verified is distinct from new.verified
    or old.sponsored is distinct from new.sponsored
    or old.listed is distinct from new.listed
    or old.commission_bps is distinct from new.commission_bps
  )
  execute function private.audit_change('verified', 'sponsored', 'listed', 'commission_bps');

create index operators_listed_idx on public.operators (listed) where listed;

-- Self-service sign-up: creates the operator (unlisted, unverified), an empty safety disclosure,
-- its regions and the caller's operator_admin role in one transaction.
create function public.register_operator(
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
          nullif(trim(p_licence_info), ''), nullif(trim(p_contact_email), ''))
  returning id into new_id;

  insert into public.operator_safety (operator_id) values (new_id);
  insert into public.operator_regions (operator_id, region_id)
    select new_id, rid from (select distinct unnest(p_region_ids) as rid) r;
  insert into public.user_roles (user_id, role, operator_id, granted_by)
    values (uid, 'operator_admin', new_id, uid);

  return jsonb_build_object('id', new_id, 'slug', candidate);
end;
$$;

revoke all on function public.register_operator(text, text, text, text, text, uuid[]) from public, anon;
grant execute on function public.register_operator(text, text, text, text, text, uuid[]) to authenticated;

-- Batches: seats_left is derived (total minus seats already taken), never set by operators.
create function private.guard_batch()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  taken integer;
begin
  if private.is_system() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.start_date < current_date then
      raise exception 'Batches must start in the future' using errcode = '22023';
    end if;
    new.seats_left := new.seats_total;
    return new;
  end if;

  if new.operator_id is distinct from old.operator_id and not private.is_staff() then
    raise exception 'Batches cannot move between operators' using errcode = '42501';
  end if;
  taken := old.seats_total - old.seats_left;
  if taken > 0 and (new.trek_id is distinct from old.trek_id
                    or new.currency is distinct from old.currency
                    or new.start_date is distinct from old.start_date
                    or new.end_date is distinct from old.end_date) then
    raise exception 'Trek, dates and currency are fixed once seats are booked. Cancel and create a new batch instead.'
      using errcode = '22023';
  end if;
  if new.seats_total < taken then
    raise exception 'Seats cannot go below the % already booked', taken using errcode = '22023';
  end if;
  new.seats_left := new.seats_total - taken;
  return new;
end;
$$;

create trigger guard_batch before insert or update on public.batches
  for each row execute function private.guard_batch();

-- Which operator a logged trek was with. A review counts toward an operator's rating only when
-- a moderator verified a log naming that operator, or the trekker completed a booking with them.
alter table public.trek_logs
  add column operator_id uuid references public.operators (id) on delete set null;
create index trek_logs_operator_id_idx on public.trek_logs (operator_id);

create or replace function private.prepare_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  log_row public.trek_logs%rowtype;
  booking_completed boolean := false;
  booking_start date;
  booking_trek uuid;
  booking_operator uuid;
begin
  if new.trek_log_id is not null then
    select * into log_row from public.trek_logs l
    where l.id = new.trek_log_id and l.user_id = new.user_id;
    if log_row.trek_id is not null then
      new.trek_id := log_row.trek_id;
    end if;
  end if;

  if new.booking_id is not null then
    select b.completion_status = 'completed', ba.start_date, ba.trek_id, ba.operator_id
      into booking_completed, booking_start, booking_trek, booking_operator
    from public.bookings b
    join public.batches ba on ba.id = b.batch_id
    where b.id = new.booking_id and b.user_id = new.user_id;
    if booking_trek is not null then
      new.trek_id := booking_trek;
      new.operator_id := booking_operator;
    end if;
  end if;

  new.is_verified :=
    coalesce(booking_completed, false)
    or coalesce(
      log_row.verification_status = 'verified'
        and (new.operator_id is null or log_row.operator_id = new.operator_id),
      false
    );
  new.trekked_on := coalesce(log_row.start_date, booking_start, new.trekked_on);
  return new;
end;
$$;

-- One review per trekker per operator per trek log is already unique; also stop review spam on
-- a single operator from one person.
create unique index reviews_user_operator_trek_idx on public.reviews (user_id, operator_id, trek_id)
  where operator_id is not null;
