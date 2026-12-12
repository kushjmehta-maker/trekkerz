-- Extensions, enums and the private schema for helper functions.

create extension if not exists postgis with schema extensions;

-- Helper functions live here so PostgREST does not expose them as RPC endpoints.
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;
alter default privileges in schema private revoke execute on functions from public;

create type public.user_tier as enum ('member', 'trekker', 'verified_trekker', 'trail_expert');
create type public.staff_role as enum ('operator_admin', 'moderator', 'admin');
create type public.trek_status as enum ('draft', 'published', 'archived');
create type public.revision_status as enum ('pending', 'approved', 'rejected');
create type public.media_type as enum ('photo', 'video_link');
create type public.verification_status as enum ('self', 'pending', 'verified', 'rejected');
create type public.evidence_type as enum ('gpx', 'certificate', 'booking', 'photo');
create type public.cert_type as enum ('bmc', 'amc', 'wfr', 'other');
create type public.batch_status as enum ('open', 'full', 'closed', 'cancelled');
create type public.payment_mode as enum ('deposit', 'full');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded');
create type public.completion_status as enum ('pending', 'completed', 'no_show');
create type public.gear_partner_type as enum ('rental', 'retail');
create type public.report_status as enum ('open', 'resolved', 'dismissed');

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
