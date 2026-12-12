-- Milestone 3: wiki-style revisions with review, draft publishing and automatic tier upgrades.

alter table public.trek_revisions
  add column gpx_track_id uuid references public.gpx_tracks (id) on delete set null,
  -- Trek updated_at when the edit was proposed, so reviewers can see if the page changed since.
  add column base_updated_at timestamptz;
create index trek_revisions_gpx_track_id_idx on public.trek_revisions (gpx_track_id);

alter table public.treks
  add column review_note text check (char_length(review_note) <= 1000);

create index treks_draft_idx on public.treks (created_at) where status = 'draft';

create trigger audit_trek_status after update of status on public.treks
  for each row when (old.status is distinct from new.status)
  execute function private.audit_change('status');

-- ---------------------------------------------------------------------------
-- Review an edit. Applies only whitelisted fields; reviewers never approve their own edits.
-- ---------------------------------------------------------------------------
create function public.review_revision(p_revision_id uuid, p_approve boolean, p_note text default null)
returns public.revision_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  rev public.trek_revisions%rowtype;
  f jsonb;
begin
  if uid is null or not private.can_moderate_content() then
    raise exception 'Only trail experts and moderators can review edits' using errcode = '42501';
  end if;

  select * into rev from public.trek_revisions where id = p_revision_id for update;
  if not found then
    raise exception 'Edit not found' using errcode = 'P0002';
  end if;
  if rev.status <> 'pending' then
    raise exception 'This edit has already been reviewed' using errcode = '22023';
  end if;
  if rev.editor_id = uid then
    raise exception 'You cannot review your own edit' using errcode = '42501';
  end if;

  if p_approve then
    f := coalesce(rev.diff -> 'fields', '{}'::jsonb);
    update public.treks t set
      summary = case when f ? 'summary' then coalesce(f ->> 'summary', '') else t.summary end,
      difficulty = case when f ? 'difficulty' then (f ->> 'difficulty')::smallint else t.difficulty end,
      max_altitude_m = case when f ? 'max_altitude_m' then (f ->> 'max_altitude_m')::integer else t.max_altitude_m end,
      distance_km = case when f ? 'distance_km' then (f ->> 'distance_km')::numeric else t.distance_km end,
      best_months = case
        when f ? 'best_months' then array(select (m #>> '{}')::smallint from jsonb_array_elements(f -> 'best_months') m)
        else t.best_months end,
      start_point_name = case when f ? 'start_point_name' then f ->> 'start_point_name' else t.start_point_name end,
      permits_text = case when f ? 'permits_text' then f ->> 'permits_text' else t.permits_text end,
      access_text = case when f ? 'access_text' then f ->> 'access_text' else t.access_text end,
      medical_help_text = case when f ? 'medical_help_text' then f ->> 'medical_help_text' else t.medical_help_text end,
      network_text = case when f ? 'network_text' then f ->> 'network_text' else t.network_text end,
      safety_notes = case when f ? 'safety_notes' then f ->> 'safety_notes' else t.safety_notes end
    where t.id = rev.trek_id;

    if jsonb_typeof(rev.diff -> 'days') = 'array' then
      delete from public.trek_days where trek_id = rev.trek_id;
      insert into public.trek_days (trek_id, day_number, title, distance_km, start_alt_m, end_alt_m, description)
      select rev.trek_id, d.day_number, d.title, d.distance_km, d.start_alt_m, d.end_alt_m, d.description
      from jsonb_to_recordset(rev.diff -> 'days')
        as d(day_number smallint, title text, distance_km numeric, start_alt_m integer, end_alt_m integer, description text);
      update public.treks
      set duration_days = (select count(*) from public.trek_days where trek_id = rev.trek_id)
      where id = rev.trek_id;
    end if;

    if rev.gpx_track_id is not null then
      update public.gpx_tracks set verified = true where id = rev.gpx_track_id and trek_id = rev.trek_id;
    end if;
  end if;

  update public.trek_revisions
  set status = case when p_approve then 'approved'::public.revision_status else 'rejected'::public.revision_status end,
      reviewer_id = uid,
      reviewed_at = now(),
      review_note = nullif(left(trim(coalesce(p_note, '')), 1000), '')
  where id = p_revision_id;

  return case when p_approve then 'approved'::public.revision_status else 'rejected'::public.revision_status end;
end;
$$;

-- ---------------------------------------------------------------------------
-- Publish or archive a new trek page proposed by a verified trekker.
-- ---------------------------------------------------------------------------
create function public.review_trek_draft(p_trek_id uuid, p_publish boolean, p_note text default null)
returns public.trek_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  draft public.treks%rowtype;
  next_status public.trek_status := case when p_publish then 'published' else 'archived' end;
begin
  if uid is null or not private.can_moderate_content() then
    raise exception 'Only trail experts and moderators can publish treks' using errcode = '42501';
  end if;
  select * into draft from public.treks where id = p_trek_id for update;
  if not found or draft.status <> 'draft' then
    raise exception 'Draft not found' using errcode = 'P0002';
  end if;
  if draft.created_by = uid then
    raise exception 'You cannot publish your own trek page' using errcode = '42501';
  end if;

  update public.treks
  set status = next_status, review_note = nullif(left(trim(coalesce(p_note, '')), 1000), '')
  where id = p_trek_id;

  if p_publish then
    update public.gpx_tracks set verified = true where trek_id = p_trek_id and uploader_id = draft.created_by;
  end if;
  return next_status;
end;
$$;

revoke execute on function public.review_revision(uuid, boolean, text) from public, anon;
revoke execute on function public.review_trek_draft(uuid, boolean, text) from public, anon;
grant execute on function public.review_revision(uuid, boolean, text) to authenticated;
grant execute on function public.review_trek_draft(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Tiers follow the evidence: 1+ logged trek = trekker; 3+ verified treks or a verified
-- mountaineering course (BMC/AMC) = verified trekker. Trail experts are appointed, never automatic.
-- ---------------------------------------------------------------------------
create function private.refresh_tier(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_tier public.user_tier;
  target public.user_tier;
  verified_logs integer;
  logged integer;
  has_course boolean;
begin
  select tier into current_tier from public.profiles where user_id = p_user_id for update;
  if not found or current_tier = 'trail_expert' then
    return;
  end if;

  select count(*) filter (where verification_status = 'verified'),
         count(*) filter (where verification_status <> 'rejected')
    into verified_logs, logged
  from public.trek_logs where user_id = p_user_id;

  select exists (
    select 1 from public.certifications
    where user_id = p_user_id and verification_status = 'verified' and type in ('bmc', 'amc')
  ) into has_course;

  target := case
    when verified_logs >= 3 or has_course then 'verified_trekker'
    when logged >= 1 then 'trekker'
    else 'member'
  end;

  if target is distinct from current_tier then
    update public.profiles set tier = target where user_id = p_user_id;
  end if;
end;
$$;

create function private.refresh_tier_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform private.refresh_tier(new.user_id);
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.user_id is distinct from new.user_id) then
    perform private.refresh_tier(old.user_id);
  end if;
  return null;
end;
$$;

create trigger refresh_tier after insert or delete or update of verification_status, user_id on public.trek_logs
  for each row execute function private.refresh_tier_trigger();
create trigger refresh_tier after insert or delete or update of verification_status, user_id, type on public.certifications
  for each row execute function private.refresh_tier_trigger();

grant execute on all functions in schema private to anon, authenticated, service_role;
