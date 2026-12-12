-- Computed fields (PostgREST): select them like columns, e.g. treks?select=slug,start_lnglat,route_geojson.
-- Geography columns otherwise come back as WKB hex, which the browser cannot use directly.

create function public.start_lnglat(t public.treks)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when t.start_point is null then null
    else jsonb_build_array(
      round(extensions.st_x(t.start_point::extensions.geometry)::numeric, 6),
      round(extensions.st_y(t.start_point::extensions.geometry)::numeric, 6)
    )
  end;
$$;

create function public.route_geojson(t public.treks)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case when t.route is null then null else extensions.st_asgeojson(t.route, 6)::jsonb end;
$$;

comment on function public.start_lnglat(public.treks) is 'Trek start point as [lng, lat].';
comment on function public.route_geojson(public.treks) is 'Trek route as a GeoJSON LineString geometry.';
