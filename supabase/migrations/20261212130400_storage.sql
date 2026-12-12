-- Storage buckets. Object paths start with the uploader's user id: <user_id>/<file>.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('trek-media', 'trek-media', true, 10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('gpx', 'gpx', true, 5242880,
    array['application/gpx+xml', 'application/xml', 'text/xml', 'application/octet-stream']),
  -- Private: certificates and trek-log evidence; owner and moderators only.
  ('evidence', 'evidence', false, 10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf',
          'application/gpx+xml', 'application/xml', 'text/xml', 'application/octet-stream'])
on conflict (id) do nothing;

-- Public buckets serve files by URL without a select policy; these policies cover the
-- owner's own folder so uploads with upsert work.
create policy trek_media_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'trek-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy trek_media_owner_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'trek-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.tier_at_least('trekker'))
  );
create policy trek_media_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'trek-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'trek-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy trek_media_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'trek-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy gpx_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'gpx' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy gpx_owner_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'gpx'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.tier_at_least('verified_trekker'))
  );
create policy gpx_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'gpx' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'gpx' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy gpx_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'gpx' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy evidence_select on storage.objects for select to authenticated
  using (
    bucket_id = 'evidence'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_staff()))
  );
create policy evidence_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'evidence' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy evidence_update on storage.objects for update to authenticated
  using (bucket_id = 'evidence' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'evidence' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy evidence_delete on storage.objects for delete to authenticated
  using (bucket_id = 'evidence' and (storage.foldername(name))[1] = (select auth.uid())::text);
