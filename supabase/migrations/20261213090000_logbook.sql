-- Milestone 4: logbook evidence rules and public contribution counts.

-- Evidence files live in the private `evidence` bucket under <user_id>/. A record may only
-- point at its owner's folder, otherwise someone could submit another trekker's certificate.
create function private.guard_evidence_path()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  -- Read through jsonb: the two tables name the column differently.
  path text := to_jsonb(new) ->> case tg_table_name when 'trek_logs' then 'evidence_path' else 'file_path' end;
begin
  if private.is_system() or path is null then
    return new;
  end if;
  if split_part(path, '/', 1) <> new.user_id::text or path like '%..%' then
    raise exception 'Evidence must be uploaded by the record owner' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_evidence_path before insert or update of evidence_path, user_id on public.trek_logs
  for each row execute function private.guard_evidence_path();
create trigger guard_evidence_path before insert or update of file_path, user_id on public.certifications
  for each row execute function private.guard_evidence_path();

-- A log moves to `pending` only with evidence; without it the trek stays self-reported.
update public.trek_logs set verification_status = 'self'
where verification_status = 'pending' and evidence_path is null and booking_id is null;
alter table public.trek_logs
  add constraint trek_logs_pending_needs_evidence
  check (verification_status <> 'pending' or evidence_path is not null or booking_id is not null) not valid;
alter table public.trek_logs validate constraint trek_logs_pending_needs_evidence;

alter table public.trek_logs
  add constraint trek_logs_reasonable_length check (end_date - start_date <= 90);

-- Counts behind contribution badges. Revisions are private to their editor and reviewers,
-- so the counts come from a definer function that exposes numbers only.
create function public.contribution_counts(p_user_id uuid)
returns table (
  approved_edits integer,
  published_pages integer,
  verified_gpx integer,
  answers integer,
  accepted_answers integer,
  condition_reports integer,
  questions integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::int from public.trek_revisions r where r.editor_id = p_user_id and r.status = 'approved'),
    (select count(*)::int from public.treks t where t.created_by = p_user_id and t.status = 'published'),
    (select count(*)::int from public.gpx_tracks g where g.uploader_id = p_user_id and g.verified),
    (select count(*)::int from public.answers a where a.user_id = p_user_id),
    (select count(*)::int from public.answers a where a.user_id = p_user_id and a.accepted),
    (select count(*)::int from public.condition_reports c where c.user_id = p_user_id),
    (select count(*)::int from public.questions q where q.user_id = p_user_id);
$$;

revoke all on function public.contribution_counts(uuid) from public;
grant execute on function public.contribution_counts(uuid) to anon, authenticated;
