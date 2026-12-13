-- Milestone 9: report handling, rate limits, admin safeguards and metrics.

-- Reports: staff resolve or dismiss; who and when is recorded by the database.
create function private.guard_report()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_system() then
    return new;
  end if;
  if new.reporter_id is distinct from old.reporter_id or new.entity_type is distinct from old.entity_type
     or new.entity_id is distinct from old.entity_id or new.reason is distinct from old.reason then
    raise exception 'Reports cannot be edited' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if new.status = 'open' then
      new.resolved_by := null;
      new.resolved_at := null;
    else
      new.resolved_by := (select auth.uid());
      new.resolved_at := now();
    end if;
  end if;
  return new;
end;
$$;

create trigger guard_report before update on public.reports
  for each row execute function private.guard_report();

create trigger audit_report_status after update of status on public.reports
  for each row when (old.status is distinct from new.status)
  execute function private.audit_change('status');

-- One open report per person per item.
create unique index reports_one_open_idx on public.reports (reporter_id, entity_type, entity_id) where status = 'open';

-- Rate limits on everything users post. Arguments: user column, max rows, window.
-- Staff and system writes (seed, definer functions) are exempt.
create function private.rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_column text := tg_argv[0];
  max_rows integer := tg_argv[1]::integer;
  window_interval interval := tg_argv[2]::interval;
  actor uuid := (select auth.uid());
  recent integer;
begin
  if actor is null or private.is_staff() then
    return new;
  end if;
  execute format(
    'select count(*) from %I.%I where %I = $1 and created_at > now() - $2',
    tg_table_schema, tg_table_name, user_column
  ) into recent using actor, window_interval;
  if recent >= max_rows then
    raise exception 'You are doing that too often. Please try again later.' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger rate_limit before insert on public.questions
  for each row execute function private.rate_limit('user_id', '20', '1 day');
create trigger rate_limit before insert on public.answers
  for each row execute function private.rate_limit('user_id', '50', '1 day');
create trigger rate_limit before insert on public.condition_reports
  for each row execute function private.rate_limit('user_id', '20', '1 day');
create trigger rate_limit before insert on public.reports
  for each row execute function private.rate_limit('reporter_id', '20', '1 day');
create trigger rate_limit before insert on public.trek_logs
  for each row execute function private.rate_limit('user_id', '50', '1 day');
create trigger rate_limit before insert on public.certifications
  for each row execute function private.rate_limit('user_id', '10', '1 day');
create trigger rate_limit before insert on public.reviews
  for each row execute function private.rate_limit('user_id', '20', '1 day');
create trigger rate_limit before insert on public.trek_revisions
  for each row execute function private.rate_limit('editor_id', '30', '1 day');
create trigger rate_limit before insert on public.saved_treks
  for each row execute function private.rate_limit('user_id', '200', '1 day');

create index questions_user_created_idx on public.questions (user_id, created_at);
create index answers_user_created_idx on public.answers (user_id, created_at);
create index condition_reports_user_created_idx on public.condition_reports (user_id, created_at);
create index reviews_user_created_idx on public.reviews (user_id, created_at);

-- Admins cannot remove their own admin role, so the last admin cannot lock everyone out.
create function private.guard_own_admin_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.role = 'admin' and old.user_id = (select auth.uid()) then
    raise exception 'You cannot remove your own admin role' using errcode = '42501';
  end if;
  return old;
end;
$$;

create trigger guard_own_admin_role before delete on public.user_roles
  for each row execute function private.guard_own_admin_role();

-- Headline numbers for the admin overview. Money is grouped by currency and in minor units.
create function public.admin_metrics(p_days integer default 30)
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
      'awaiting', (select count(*) from public.operators where not listed)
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
      'reports', (select count(*) from public.reports where status = 'open')
    )
  ) into result;
  return result;
end;
$$;

revoke all on function public.admin_metrics(integer) from public, anon;
grant execute on function public.admin_metrics(integer) to authenticated;
