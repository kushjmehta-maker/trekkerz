-- Auth helpers, signup hook, guard triggers for privileged columns, review verification,
-- operator rating cache and audit logging.

-- ---------------------------------------------------------------------------
-- Auth helpers (security definer so policies can call them without RLS recursion)
-- ---------------------------------------------------------------------------

-- True when running as the database owner or service role (migrations, seed, security
-- definer functions, server-side admin client), not as an API user.
create function private.is_system()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user not in ('anon', 'authenticated');
$$;

create function private.has_role(_role public.staff_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = _role
  );
$$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = 'admin'
  );
$$;

create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role in ('moderator', 'admin')
  );
$$;

create function private.is_operator_admin(_operator_id uuid)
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
      and ur.operator_id = _operator_id
  );
$$;

create function private.is_operator_admin_of_batch(_batch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.batches b
    join public.user_roles ur on ur.operator_id = b.operator_id
    where b.id = _batch_id
      and ur.user_id = (select auth.uid())
      and ur.role = 'operator_admin'
  );
$$;

create function private.current_tier()
returns public.user_tier
language sql
stable
security definer
set search_path = ''
as $$
  select p.tier from public.profiles p where p.user_id = (select auth.uid());
$$;

create function private.tier_at_least(_tier public.user_tier)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.tier >= _tier from public.profiles p where p.user_id = (select auth.uid())),
    false
  );
$$;

-- Trail experts and staff can review content (revisions, GPX, drafts).
create function private.can_moderate_content()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_staff() or private.tier_at_least('trail_expert');
$$;

create function private.can_edit_trek(_trek_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_moderate_content()
    or exists (
      select 1 from public.treks t
      where t.id = _trek_id and t.created_by = (select auth.uid()) and t.status = 'draft'
    );
$$;

-- ---------------------------------------------------------------------------
-- Profile on signup
-- ---------------------------------------------------------------------------

-- Handles default to a random value rather than the email local part, so signing up
-- never publishes any part of the user's email address.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  full_name text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')), '');
  base text;
  candidate text;
begin
  base := left(regexp_replace(lower(coalesce(full_name, '')), '[^a-z0-9_]', '', 'g'), 20);
  if char_length(base) < 3 then
    base := 'trekker';
  end if;

  candidate := base || '_' || substr(md5(random()::text), 1, 6);
  while exists (select 1 from public.profiles where handle = candidate) loop
    candidate := base || '_' || substr(md5(random()::text), 1, 6);
  end loop;

  insert into public.profiles (user_id, handle, display_name, avatar_url)
  values (
    new.id,
    candidate,
    left(coalesce(full_name, 'Trekker'), 80),
    left(new.raw_user_meta_data ->> 'avatar_url', 500)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Guards for privileged columns (RLS controls rows; these control columns)
-- ---------------------------------------------------------------------------

create function private.guard_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'profiles.user_id is immutable' using errcode = '42501';
  end if;
  if new.tier is distinct from old.tier and not (private.is_system() or private.is_admin()) then
    raise exception 'Tier is earned through verification and cannot be set directly'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_profile before update on public.profiles
  for each row execute function private.guard_profile();

create function private.guard_operator()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_system() then
    return new;
  end if;
  if (new.verified is distinct from old.verified or new.sponsored is distinct from old.sponsored)
     and not private.is_staff() then
    raise exception 'Only moderators can change verification or sponsorship' using errcode = '42501';
  end if;
  if new.rating_cache is distinct from old.rating_cache or new.rating_count is distinct from old.rating_count then
    raise exception 'Ratings are computed from verified reviews' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_operator before update on public.operators
  for each row execute function private.guard_operator();

-- Shared by trek_logs and certifications: owners submit, moderators verify, nobody verifies
-- their own record, and verified records are locked for their owners.
create function private.guard_verification()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if private.is_system() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.verification_status not in ('self', 'pending') then
      raise exception 'New records start unverified' using errcode = '42501';
    end if;
    new.verified_by := null;
    new.verified_at := null;
    return new;
  end if;

  if old.verification_status = 'verified' and not private.is_staff() then
    raise exception 'Verified records are locked' using errcode = '42501';
  end if;

  if new.verification_status is distinct from old.verification_status
     and new.verification_status in ('verified', 'rejected') then
    if not private.is_staff() then
      raise exception 'Only moderators can verify records' using errcode = '42501';
    end if;
    if new.user_id = uid then
      raise exception 'You cannot verify your own record' using errcode = '42501';
    end if;
    new.verified_by := uid;
    new.verified_at := now();
  elsif new.verification_status in ('self', 'pending') then
    new.verified_by := null;
    new.verified_at := null;
  elsif new.verified_by is distinct from old.verified_by or new.verified_at is distinct from old.verified_at then
    raise exception 'Verification fields are managed by moderators' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_verification before insert or update on public.trek_logs
  for each row execute function private.guard_verification();
create trigger guard_verification before insert or update on public.certifications
  for each row execute function private.guard_verification();

-- Answer authors edit their text; only the question author or a moderator accepts an answer.
create function private.guard_answer()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  is_question_author boolean;
begin
  if private.is_system() then
    return new;
  end if;

  is_question_author := exists (
    select 1 from public.questions q where q.id = new.question_id and q.user_id = uid
  );

  if tg_op = 'UPDATE' then
    if new.question_id is distinct from old.question_id or new.user_id is distinct from old.user_id then
      raise exception 'Answer ownership is immutable' using errcode = '42501';
    end if;
    if new.user_id <> uid and new.body is distinct from old.body then
      raise exception 'Only the author can edit an answer' using errcode = '42501';
    end if;
  end if;

  if new.accepted is distinct from coalesce(case when tg_op = 'UPDATE' then old.accepted end, false)
     and not (is_question_author or private.can_moderate_content()) then
    raise exception 'Only the question author can accept an answer' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_answer before insert or update on public.answers
  for each row execute function private.guard_answer();

-- ---------------------------------------------------------------------------
-- Reviews: verification flag, trek date, and operator rating cache
-- ---------------------------------------------------------------------------

create function private.prepare_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  log_row public.trek_logs%rowtype;
  booking_completed boolean := false;
  booking_start date;
begin
  if new.trek_log_id is not null then
    select * into log_row from public.trek_logs l
    where l.id = new.trek_log_id and l.user_id = new.user_id;
  end if;

  if new.booking_id is not null then
    select b.completion_status = 'completed', ba.start_date
      into booking_completed, booking_start
    from public.bookings b
    join public.batches ba on ba.id = b.batch_id
    where b.id = new.booking_id and b.user_id = new.user_id;
  end if;

  new.is_verified := coalesce(log_row.verification_status = 'verified', false)
    or coalesce(booking_completed, false);
  new.trekked_on := coalesce(log_row.start_date, booking_start, new.trekked_on);
  return new;
end;
$$;

create trigger prepare_review before insert or update on public.reviews
  for each row execute function private.prepare_review();

create function private.refresh_operator_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ops uuid[] := '{}';
begin
  if tg_op in ('UPDATE', 'DELETE') then
    ops := ops || old.operator_id;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    ops := ops || new.operator_id;
  end if;

  update public.operators o
  set rating_cache = s.avg_rating, rating_count = s.review_count
  from (
    select
      op_id,
      (select round(avg(r.rating_overall)::numeric, 2) from public.reviews r
        where r.operator_id = op_id and r.is_verified) as avg_rating,
      (select count(*)::int from public.reviews r
        where r.operator_id = op_id and r.is_verified) as review_count
    from unnest(ops) as op_id
    where op_id is not null
  ) s
  where o.id = s.op_id;
  return null;
end;
$$;

create trigger refresh_operator_rating after insert or update or delete on public.reviews
  for each row execute function private.refresh_operator_rating();

-- Re-run prepare_review when the underlying log or booking changes state.
create function private.touch_reviews_for_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reviews set updated_at = now() where trek_log_id = new.id;
  return null;
end;
$$;

create trigger touch_reviews after update of verification_status on public.trek_logs
  for each row when (old.verification_status is distinct from new.verification_status)
  execute function private.touch_reviews_for_log();

create function private.touch_reviews_for_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reviews set updated_at = now() where booking_id = new.id;
  return null;
end;
$$;

create trigger touch_reviews after update of completion_status on public.bookings
  for each row when (old.completion_status is distinct from new.completion_status)
  execute function private.touch_reviews_for_booking();

-- ---------------------------------------------------------------------------
-- Audit log: trigger arguments name the columns to record
-- ---------------------------------------------------------------------------

create function private.audit_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb := to_jsonb(old);
  new_row jsonb := to_jsonb(new);
  row_data jsonb := coalesce(new_row, old_row);
  changes jsonb := '{}'::jsonb;
  col text;
begin
  if tg_nargs > 0 then
    foreach col in array tg_argv loop
      changes := changes || jsonb_build_object(
        col, jsonb_build_object('old', old_row -> col, 'new', new_row -> col)
      );
    end loop;
  end if;

  insert into public.audit_log (actor_id, action, entity, entity_id, data)
  values (
    (select auth.uid()),
    lower(tg_op),
    tg_table_name,
    coalesce(row_data ->> 'id', row_data ->> 'user_id', row_data ->> 'operator_id')::uuid,
    changes
  );
  return null;
end;
$$;

create trigger audit_roles after insert or update or delete on public.user_roles
  for each row execute function private.audit_change('user_id', 'role', 'operator_id');
create trigger audit_tier after update of tier on public.profiles
  for each row when (old.tier is distinct from new.tier)
  execute function private.audit_change('tier');
create trigger audit_verification after update of verification_status on public.trek_logs
  for each row when (old.verification_status is distinct from new.verification_status)
  execute function private.audit_change('verification_status');
create trigger audit_verification after update of verification_status on public.certifications
  for each row when (old.verification_status is distinct from new.verification_status)
  execute function private.audit_change('verification_status');
create trigger audit_operator_flags after update of verified, sponsored on public.operators
  for each row when (old.verified is distinct from new.verified or old.sponsored is distinct from new.sponsored)
  execute function private.audit_change('verified', 'sponsored');
create trigger audit_revision_status after update of status on public.trek_revisions
  for each row when (old.status is distinct from new.status)
  execute function private.audit_change('status', 'reviewer_id');
create trigger audit_booking_status after update of payment_status, completion_status on public.bookings
  for each row when (
    old.payment_status is distinct from new.payment_status
    or old.completion_status is distinct from new.completion_status
  )
  execute function private.audit_change('payment_status', 'completion_status');

-- Helpers are called from RLS policies, so API roles need execute.
grant execute on all functions in schema private to anon, authenticated, service_role;
