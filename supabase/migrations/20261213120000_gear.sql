-- Milestone 8: gear partners near a trek's start, and outbound click tracking.

-- Clicks keep a salted, daily-rotating hash of the visitor (never the IP) so repeated clicks
-- can be counted once.
alter table public.gear_clicks
  add column visitor_hash text check (visitor_hash ~ '^[0-9a-f]{64}$');
create index gear_clicks_dedupe_idx on public.gear_clicks (partner_id, visitor_hash, created_at desc);
create index gear_clicks_created_at_idx on public.gear_clicks (created_at);

-- Rental shops within p_radius_km (straight line) of the trek's start point (nearest first), then online shops.
create function public.gear_partners_for_trek(p_trek_id uuid, p_radius_km integer default 50)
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
  where t.id = p_trek_id and t.status = 'published'
  order by p.location is null, distance_km nulls last, p.name
  limit 12;
$$;

grant execute on function public.gear_partners_for_trek(uuid, integer) to anon, authenticated;

-- Records an outbound click. Called by /api/out/[partnerId] before redirecting. One click per
-- visitor, partner and trek is counted every 30 minutes.
create function public.record_gear_click(p_partner_id uuid, p_visitor_hash text, p_trek_id uuid default null)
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
  if not exists (select 1 from public.gear_partners g where g.id = p_partner_id) then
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

revoke all on function public.record_gear_click(uuid, text, uuid) from public;
grant execute on function public.record_gear_click(uuid, text, uuid) to anon, authenticated;
