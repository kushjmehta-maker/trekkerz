-- Self-serve account deletion (account page > Delete your account).
--
-- Deleting the auth user cascades to the profile and everything the person posted. Two things
-- outlive the account: trek edits and GPX tracks already published (they belong to the trek
-- pages), and records of paid bookings, which tax law requires us to keep. Those bookings are
-- detached from the account and stripped of phone numbers, emergency contacts and trekker details.

alter table public.bookings alter column user_id drop not null;
alter table public.bookings drop constraint bookings_user_id_fkey;
alter table public.bookings
  add constraint bookings_user_id_fkey foreign key (user_id) references public.profiles (user_id) on delete set null;

-- Admins still cannot remove their own admin role, except by deleting their whole account.
create or replace function private.guard_own_admin_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.role = 'admin' and old.user_id = (select auth.uid())
     and current_setting('trekkerz.deleting_account', true) is distinct from old.user_id::text then
    raise exception 'You cannot remove your own admin role' using errcode = '42501';
  end if;
  return old;
end;
$$;

create or replace function public.set_booking_completion(p_booking_id uuid, p_status public.completion_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  booking record;
  log_id uuid;
begin
  select b.*, ba.operator_id, ba.trek_id, ba.start_date, ba.end_date, t.max_altitude_m
    into booking
  from public.bookings b
  join public.batches ba on ba.id = b.batch_id
  join public.treks t on t.id = ba.trek_id
  where b.id = p_booking_id
  for update of b;

  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if not (private.is_operator_admin(booking.operator_id) or private.is_staff()) then
    raise exception 'Only this operator can confirm completion' using errcode = '42501';
  end if;
  if booking.user_id = uid then
    raise exception 'You cannot confirm your own booking' using errcode = '42501';
  end if;
  if booking.payment_status <> 'paid' then
    raise exception 'Only paid bookings can be marked' using errcode = '22023';
  end if;
  if booking.start_date > current_date then
    raise exception 'You can mark this booking once the trek has started' using errcode = '22023';
  end if;
  if booking.completion_status <> 'pending' and not private.is_staff() then
    raise exception 'This booking has already been marked' using errcode = '22023';
  end if;
  if p_status = 'pending' then
    -- Staff correction: undo a mistaken mark, including the log it created.
    if not private.is_staff() then
      raise exception 'Choose completed or no-show' using errcode = '22023';
    end if;
    update public.bookings
    set completion_status = 'pending', completed_confirmed_by = null, completed_at = null
    where id = p_booking_id;
    delete from public.trek_logs where booking_id = p_booking_id and evidence_type = 'booking';
    return;
  end if;

  update public.bookings
  set completion_status = p_status, completed_confirmed_by = uid, completed_at = now()
  where id = p_booking_id;

  select l.id into log_id from public.trek_logs l where l.booking_id = p_booking_id limit 1;

  if p_status = 'completed' then
    -- A deleted account's past bookings have no user; there is no logbook to add to.
    if log_id is null and booking.user_id is not null then
      insert into public.trek_logs (
        user_id, trek_id, operator_id, start_date, end_date, max_altitude_m, evidence_type, booking_id,
        verification_status, verified_by, verified_at
      )
      values (
        booking.user_id, booking.trek_id, booking.operator_id, booking.start_date, booking.end_date,
        booking.max_altitude_m, 'booking', p_booking_id, 'verified', uid, now()
      );
    elsif log_id is not null then
      update public.trek_logs
      set verification_status = 'verified', verified_by = uid, verified_at = now(), operator_id = booking.operator_id
      where id = log_id;
    end if;
  elsif log_id is not null then
    update public.trek_logs
    set verification_status = 'rejected', verified_by = uid, verified_at = now()
    where id = log_id and evidence_type = 'booking';
  end if;
end;
$$;

create function public.delete_my_account(p_dry_run boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sign in to delete your account' using errcode = '42501';
  end if;
  if exists (select 1 from public.user_roles where user_id = uid and role = 'admin')
     and not exists (select 1 from public.user_roles where role = 'admin' and user_id <> uid) then
    raise exception 'You are the only admin. Make someone else an admin before deleting your account.' using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.bookings b
    join public.batches ba on ba.id = b.batch_id
    where b.user_id = uid and b.payment_status = 'paid' and ba.end_date >= current_date
  ) then
    raise exception 'You have an upcoming paid booking. Ask the operator to cancel it, then delete your account.' using errcode = '22023';
  end if;
  if p_dry_run then
    return;
  end if;

  -- Unpaid bookings go, which releases any held seats. Paid and refunded ones stay, without personal details.
  delete from public.bookings where user_id = uid and payment_status not in ('paid', 'refunded');
  update public.bookings
  set trekker_details = '[]'::jsonb, contact_phone = null, emergency_name = null, emergency_phone = null
  where user_id = uid;
  -- GPX uploads nobody approved go; approved tracks stay on their trek pages.
  delete from public.gpx_tracks where uploader_id = uid and not verified;

  perform set_config('trekkerz.deleting_account', uid::text, true);
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account(boolean) from public, anon;
grant execute on function public.delete_my_account(boolean) to authenticated;
