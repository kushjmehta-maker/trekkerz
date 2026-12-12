-- Atomic creation of a draft trek page (trek + itinerary). Drafts stay private to the
-- creator and reviewers until a trail expert or moderator publishes them.

create function public.create_trek_draft(p_trek jsonb, p_days jsonb)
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
  if uid is null or not private.tier_at_least('verified_trekker') then
    raise exception 'Only Verified Trekkers can create trek pages' using errcode = '42501';
  end if;
  if (select count(*) from public.treks t where t.created_by = uid and t.status = 'draft') >= 5 then
    raise exception 'You already have 5 trek pages awaiting review' using errcode = '22023';
  end if;
  if jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) = 0 then
    raise exception 'Add at least one itinerary day' using errcode = '22023';
  end if;

  base_slug := left(trim(both '-' from regexp_replace(lower(coalesce(p_trek ->> 'name', '')), '[^a-z0-9]+', '-', 'g')), 60);
  base_slug := trim(both '-' from base_slug);
  if base_slug = '' then
    base_slug := 'trek';
  end if;
  candidate := base_slug;
  while exists (select 1 from public.treks t where t.slug = candidate) loop
    suffix := suffix + 1;
    candidate := base_slug || '-' || suffix;
  end loop;

  insert into public.treks (
    region_id, slug, name, summary, difficulty, max_altitude_m, distance_km, best_months,
    start_point, start_point_name, permits_text, access_text, medical_help_text, network_text,
    safety_notes, status, created_by, duration_days
  ) values (
    (p_trek ->> 'region_id')::uuid,
    candidate,
    p_trek ->> 'name',
    coalesce(p_trek ->> 'summary', ''),
    (p_trek ->> 'difficulty')::smallint,
    (p_trek ->> 'max_altitude_m')::integer,
    (p_trek ->> 'distance_km')::numeric,
    array(select (m #>> '{}')::smallint from jsonb_array_elements(coalesce(p_trek -> 'best_months', '[]'::jsonb)) m),
    case
      when p_trek ->> 'start_lng' is not null and p_trek ->> 'start_lat' is not null then
        extensions.st_setsrid(
          extensions.st_makepoint((p_trek ->> 'start_lng')::float8, (p_trek ->> 'start_lat')::float8), 4326
        )::extensions.geography
    end,
    p_trek ->> 'start_point_name',
    p_trek ->> 'permits_text',
    p_trek ->> 'access_text',
    p_trek ->> 'medical_help_text',
    p_trek ->> 'network_text',
    p_trek ->> 'safety_notes',
    'draft',
    uid,
    jsonb_array_length(p_days)
  )
  returning id into new_id;

  insert into public.trek_days (trek_id, day_number, title, distance_km, start_alt_m, end_alt_m, description)
  select new_id, d.day_number, d.title, d.distance_km, d.start_alt_m, d.end_alt_m, d.description
  from jsonb_to_recordset(p_days)
    as d(day_number smallint, title text, distance_km numeric, start_alt_m integer, end_alt_m integer, description text);

  return jsonb_build_object('id', new_id, 'slug', candidate);
end;
$$;

revoke execute on function public.create_trek_draft(jsonb, jsonb) from public, anon;
grant execute on function public.create_trek_draft(jsonb, jsonb) to authenticated;
