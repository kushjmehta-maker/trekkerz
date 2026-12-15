-- Fixes to 20261215120000_operator_onboarding.sql found in review:
-- 1. The storage delete policy compared the company name, not the file path, so verified operators
--    could still delete their files. Documents are now locked when the operator is verified and
--    stay locked even if the badge is later removed.
-- 2. Staff could create an operator that was already verified, or move a required check to
--    another key; both now go through the checklist rules.
-- 3. A badge removed by a licence or name change was not written to the audit log.

alter table public.operator_documents add column locked boolean not null default false;
update public.operator_documents d set locked = true
from public.operators o where o.id = d.operator_id and o.verified;

-- True when the file at `_path` backs a verification: its record is locked, or its operator is
-- verified now. Takes the path as an argument so callers never resolve `name` against operators.
create function private.operator_document_locked(_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.operator_documents d where d.file_path = _path and d.locked)
      or exists (select 1 from public.operators o where o.id::text = split_part(_path, '/', 1) and o.verified);
$$;

drop policy operator_documents_storage_delete on storage.objects;
create policy operator_documents_storage_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'operator-documents'
    and (
      (select private.is_staff())
      or (private.is_operator_admin_text((storage.foldername(name))[1]) and not private.operator_document_locked(name))
    )
  );

drop policy operator_documents_delete on public.operator_documents;
create policy operator_documents_delete on public.operator_documents for delete to authenticated
  using (
    (select private.is_staff())
    or (
      (select private.is_operator_admin(operator_id))
      and not locked
      and not exists (select 1 from public.operators o where o.id = operator_id and o.verified)
    )
  );

-- Only staff lock documents, and only by verifying (see lock_operator_documents below).
create or replace function private.guard_operator_document()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_system() then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if not private.is_staff() then
      raise exception 'Documents cannot be changed after upload' using errcode = '42501';
    end if;
    if new.file_path is distinct from old.file_path or new.operator_id is distinct from old.operator_id then
      raise exception 'Documents cannot be moved' using errcode = '22023';
    end if;
    return new;
  end if;
  new.uploaded_by := (select auth.uid());
  new.locked := false;
  if split_part(new.file_path, '/', 1) <> new.operator_id::text or new.file_path like '%..%' then
    raise exception 'Documents must be stored in the operator''s folder' using errcode = '42501';
  end if;
  if (select count(*) from public.operator_documents d where d.operator_id = new.operator_id) >= 30 then
    raise exception 'You can keep at most 30 documents. Remove old ones first.' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger guard_operator_document on public.operator_documents;
create trigger guard_operator_document before insert or update on public.operator_documents
  for each row execute function private.guard_operator_document();

-- Verifying locks every document on file at that moment.
create function private.lock_operator_documents()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.operator_documents set locked = true where operator_id = new.id and not locked;
  return null;
end;
$$;

create trigger lock_operator_documents after update on public.operators
  for each row when (new.verified and not old.verified)
  execute function private.lock_operator_documents();

-- New operators always start unverified, whoever creates them.
create function private.guard_new_operator()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_system() then
    new.verified := false;
    new.verified_at := null;
    new.verification_requested_at := null;
  end if;
  return new;
end;
$$;

create trigger guard_new_operator before insert on public.operators
  for each row execute function private.guard_new_operator();

-- A check cannot be re-keyed or moved; untick and tick instead, so the rules above apply.
create or replace function private.guard_operator_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if not private.is_system()
       and old.check_key = any (private.required_operator_checks())
       and exists (select 1 from public.operators o where o.id = old.operator_id and o.verified) then
      raise exception 'Remove the Verified badge before unticking a required check' using errcode = '22023';
    end if;
    return old;
  end if;
  if private.is_system() then
    return new;
  end if;
  if tg_op = 'UPDATE' and (new.check_key is distinct from old.check_key or new.operator_id is distinct from old.operator_id) then
    raise exception 'Untick the check and tick another instead' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' and new.note is not distinct from old.note then
    new.checked_by := old.checked_by;
    new.checked_at := old.checked_at;
  else
    new.checked_by := (select auth.uid());
    new.checked_at := now();
  end if;
  return new;
end;
$$;

-- Audit every change to these flags, including ones made by guard_operator (a column list on the
-- trigger would miss them).
drop trigger audit_operator_flags on public.operators;
create trigger audit_operator_flags after update on public.operators
  for each row when (
    old.verified is distinct from new.verified
    or old.sponsored is distinct from new.sponsored
    or old.listed is distinct from new.listed
    or old.commission_bps is distinct from new.commission_bps
  )
  execute function private.audit_change('verified', 'sponsored', 'listed', 'commission_bps');
