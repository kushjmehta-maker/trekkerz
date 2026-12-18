-- Review fixes for 20261218120000_operator_booking_method.sql.
--
-- 1. Outbound clicks are recorded only by the server. The visitor hash is salted with a secret
--    only the server knows, so a hash sent straight to the API proves nothing; anyone could have
--    inflated an operator's (or a gear partner's) clicks with random hashes. /api/go and /api/out
--    now call these functions with the secret key and pass the signed-in user explicitly.
-- 2. A departure's own booking link takes precedence over the operator's, so it is audited like
--    the operator's link (and staff are emailed by the app).
-- 3. Staff click totals are counted in the database, not from a capped list of rows.

drop function public.record_operator_click(uuid, text, uuid);
create function public.record_operator_click(
  p_operator_id uuid,
  p_visitor_hash text,
  p_batch_id uuid default null,
  p_user_id uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  batch uuid := p_batch_id;
  member uuid := p_user_id;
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
  if member is not null and not exists (select 1 from public.profiles p where p.user_id = member) then
    member := null;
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
  values (p_operator_id, batch, member, p_visitor_hash);
  return true;
end;
$$;

revoke all on function public.record_operator_click(uuid, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.record_operator_click(uuid, text, uuid, uuid) to service_role;

drop function public.record_gear_click(uuid, text, uuid);
create function public.record_gear_click(
  p_partner_id uuid,
  p_visitor_hash text,
  p_trek_id uuid default null,
  p_user_id uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  trek uuid := p_trek_id;
  member uuid := p_user_id;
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
  if member is not null and not exists (select 1 from public.profiles p where p.user_id = member) then
    member := null;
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
  values (p_partner_id, trek, member, p_visitor_hash);
  return true;
end;
$$;

revoke all on function public.record_gear_click(uuid, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.record_gear_click(uuid, text, uuid, uuid) to service_role;

-- Departure links: who set or changed them, and when.
create trigger audit_batch_booking_url_insert after insert on public.batches
  for each row when (new.booking_url is not null)
  execute function private.audit_change('booking_url');
create trigger audit_batch_booking_url_update after update on public.batches
  for each row when (old.booking_url is distinct from new.booking_url)
  execute function private.audit_change('booking_url');

-- Website clicks per operator over the last p_days, for the staff operators page.
create function public.operator_click_totals(p_days integer default 30)
returns table (operator_id uuid, clicks bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_staff() then
    raise exception 'Only staff can see click totals' using errcode = '42501';
  end if;
  return query
    select c.operator_id, count(*)
    from public.operator_clicks c
    where c.created_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 365))
    group by c.operator_id;
end;
$$;

revoke all on function public.operator_click_totals(integer) from public, anon;
grant execute on function public.operator_click_totals(integer) to authenticated;
