-- Milestone 6: bookings with seat holds, payment confirmation and completion.
--
-- Trust model:
--   * create_booking / cancel_pending_booking: any signed-in user, for themselves. Prices, seats and
--     commission are computed here, never taken from the client.
--   * attach_payment_order / confirm_booking_payment / release_expired_holds: service_role only. The
--     server verifies the payment provider's signature first, then calls these with the secret key.
--   * confirm_mock_payment: development only; refuses unless private.app_settings.mock_payments is true
--     (set by the seed, never by migrations).
--   * set_booking_completion: the operator's admins (or staff) after the trek has started.

alter table public.bookings
  add column payable_now_minor bigint not null default 0 check (payable_now_minor >= 0),
  add column hold_expires_at timestamptz,
  add column contact_name text check (char_length(contact_name) <= 120),
  add column contact_email text check (char_length(contact_email) <= 254),
  add column contact_phone text check (char_length(contact_phone) <= 30),
  add column emergency_name text check (char_length(emergency_name) <= 120),
  add column emergency_phone text check (char_length(emergency_phone) <= 30),
  add column paid_at timestamptz,
  add column cancelled_at timestamptz,
  -- Set when a payment arrives after its seat hold lapsed and the seats were gone: staff must refund.
  add column needs_attention boolean not null default false,
  add constraint bookings_details_size check (pg_column_size(trekker_details) <= 20000),
  add constraint bookings_payable_le_amount check (payable_now_minor <= amount_minor);

create index bookings_hold_idx on public.bookings (hold_expires_at) where payment_status = 'pending';
create index bookings_attention_idx on public.bookings (created_at) where needs_attention;

create table private.app_settings (
  key text primary key,
  value jsonb not null
);
revoke all on private.app_settings from public, anon, authenticated;

-- Deposit share of the total, in basis points. Mirrored in src/lib/booking/pricing.ts.
create function private.deposit_bps()
returns integer
language sql
immutable
as $$ select 2000 $$;

create function private.hold_minutes()
returns integer
language sql
immutable
as $$ select 15 $$;

-- Puts seats from lapsed, unpaid holds back on sale.
create function private.release_holds(p_batch_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  released integer := 0;
  rec record;
begin
  for rec in
    update public.bookings b
    set payment_status = 'expired', hold_expires_at = null
    where b.payment_status = 'pending'
      and b.hold_expires_at < now()
      and (p_batch_id is null or b.batch_id = p_batch_id)
    returning b.batch_id, b.trekkers_count
  loop
    update public.batches ba
    set seats_left = least(ba.seats_total, ba.seats_left + rec.trekkers_count)
    where ba.id = rec.batch_id;
    released := released + rec.trekkers_count;
  end loop;
  return released;
end;
$$;

revoke all on function private.release_holds(uuid) from public, anon, authenticated;

create function public.release_expired_holds()
returns integer
language sql
security definer
set search_path = ''
as $$ select private.release_holds(null) $$;

revoke all on function public.release_expired_holds() from public, anon, authenticated;
grant execute on function public.release_expired_holds() to service_role;

create function public.create_booking(
  p_batch_id uuid,
  p_trekkers_count integer,
  p_trekker_details jsonb,
  p_payment_mode public.payment_mode,
  p_contact_name text,
  p_contact_phone text,
  p_emergency_name text,
  p_emergency_phone text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  batch record;
  amount bigint;
  payable bigint;
  new_id uuid;
  expires timestamptz := now() + make_interval(mins => private.hold_minutes());
begin
  if uid is null then
    raise exception 'Sign in to book' using errcode = '42501';
  end if;
  if p_trekkers_count is null or p_trekkers_count < 1 or p_trekkers_count > 10 then
    raise exception 'Book between 1 and 10 trekkers' using errcode = '22023';
  end if;
  if jsonb_typeof(p_trekker_details) <> 'array' or jsonb_array_length(p_trekker_details) <> p_trekkers_count then
    raise exception 'Add details for every trekker' using errcode = '22023';
  end if;
  if (select count(*) from public.bookings b
      where b.user_id = uid and b.payment_status = 'pending' and b.hold_expires_at > now()) >= 3 then
    raise exception 'You have 3 unpaid bookings. Pay for or cancel one first.' using errcode = '22023';
  end if;

  perform private.release_holds(p_batch_id);

  select ba.*, o.verified, o.listed, o.commission_bps
    into batch
  from public.batches ba
  join public.operators o on o.id = ba.operator_id
  join public.treks t on t.id = ba.trek_id and t.status = 'published'
  where ba.id = p_batch_id
  for update of ba;

  if not found then
    raise exception 'This departure is not available' using errcode = 'P0002';
  end if;
  if not (batch.verified and batch.listed) then
    raise exception 'This operator cannot take bookings yet' using errcode = '22023';
  end if;
  if batch.status <> 'open' or batch.start_date <= current_date then
    raise exception 'This departure is no longer open for booking' using errcode = '22023';
  end if;
  if batch.seats_left < p_trekkers_count then
    raise exception 'Only % seats are left on this departure', batch.seats_left using errcode = '22023';
  end if;

  amount := batch.price_minor * p_trekkers_count;
  payable := case p_payment_mode
    when 'full' then amount
    else round(amount * private.deposit_bps() / 10000.0)::bigint
  end;

  insert into public.bookings (
    batch_id, user_id, trekkers_count, trekker_details, amount_minor, currency, commission_bps,
    payment_mode, payable_now_minor, hold_expires_at, contact_name, contact_email, contact_phone,
    emergency_name, emergency_phone
  )
  values (
    p_batch_id, uid, p_trekkers_count, p_trekker_details, amount, batch.currency, batch.commission_bps,
    p_payment_mode, payable, expires, nullif(trim(p_contact_name), ''),
    (select u.email from auth.users u where u.id = uid), nullif(trim(p_contact_phone), ''),
    nullif(trim(p_emergency_name), ''), nullif(trim(p_emergency_phone), '')
  )
  returning id into new_id;

  update public.batches set seats_left = seats_left - p_trekkers_count where id = p_batch_id;

  return jsonb_build_object(
    'id', new_id,
    'amount_minor', amount,
    'payable_now_minor', payable,
    'currency', batch.currency,
    'hold_expires_at', expires
  );
end;
$$;

revoke all on function public.create_booking(uuid, integer, jsonb, public.payment_mode, text, text, text, text) from public, anon;
grant execute on function public.create_booking(uuid, integer, jsonb, public.payment_mode, text, text, text, text) to authenticated;

create function public.cancel_pending_booking(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking record;
begin
  select * into booking from public.bookings b
  where b.id = p_booking_id and b.user_id = (select auth.uid())
  for update;
  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if booking.payment_status <> 'pending' then
    raise exception 'Only unpaid bookings can be cancelled here' using errcode = '22023';
  end if;
  update public.bookings
  set payment_status = 'cancelled', cancelled_at = now(), hold_expires_at = null
  where id = p_booking_id;
  if booking.hold_expires_at > now() then
    update public.batches ba
    set seats_left = least(ba.seats_total, ba.seats_left + booking.trekkers_count)
    where ba.id = booking.batch_id;
  end if;
end;
$$;

revoke all on function public.cancel_pending_booking(uuid) from public, anon;
grant execute on function public.cancel_pending_booking(uuid) to authenticated;

-- Records the provider order created for a booking. Idempotent for the same order.
create function public.attach_payment_order(p_booking_id uuid, p_provider text, p_order_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.bookings
  set provider = p_provider, provider_order_id = p_order_id
  where id = p_booking_id
    and payment_status = 'pending'
    and (provider_order_id is null or provider_order_id = p_order_id);
  if not found then
    raise exception 'Booking is not awaiting payment' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.attach_payment_order(uuid, text, text) from public, anon, authenticated;
grant execute on function public.attach_payment_order(uuid, text, text) to service_role;

-- Marks a booking paid. If the hold lapsed meanwhile, seats are taken again when available;
-- otherwise the booking is flagged for a refund. Returns the booking id once, then null when
-- called again for an already-paid booking (so emails are sent once).
create function private.mark_paid(p_booking_id uuid, p_payment_id text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking record;
  seats integer;
begin
  select * into booking from public.bookings b where b.id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if booking.payment_status = 'paid' then
    return null;
  end if;

  if booking.payment_status in ('expired', 'cancelled') then
    select ba.seats_left into seats from public.batches ba where ba.id = booking.batch_id for update;
    if seats >= booking.trekkers_count then
      update public.batches set seats_left = seats_left - booking.trekkers_count where id = booking.batch_id;
    else
      update public.bookings set needs_attention = true where id = p_booking_id;
    end if;
  end if;

  update public.bookings
  set payment_status = 'paid', paid_at = now(), hold_expires_at = null, provider_payment_id = p_payment_id
  where id = p_booking_id;
  return p_booking_id;
end;
$$;

revoke all on function private.mark_paid(uuid, text) from public, anon, authenticated;

create function public.confirm_booking_payment(p_order_id text, p_payment_id text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking_id uuid;
begin
  select b.id into booking_id from public.bookings b where b.provider_order_id = p_order_id;
  if booking_id is null then
    raise exception 'No booking for this order' using errcode = 'P0002';
  end if;
  return private.mark_paid(booking_id, p_payment_id);
end;
$$;

revoke all on function public.confirm_booking_payment(text, text) from public, anon, authenticated;
grant execute on function public.confirm_booking_payment(text, text) to service_role;

create function public.confirm_mock_payment(p_booking_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select s.value = 'true'::jsonb from private.app_settings s where s.key = 'mock_payments'), false) is not true then
    raise exception 'Test payments are disabled' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.bookings b
    where b.id = p_booking_id and b.user_id = (select auth.uid()) and b.payment_status in ('pending', 'paid')
  ) then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  update public.bookings
  set provider = 'mock', provider_order_id = coalesce(provider_order_id, 'mock_' || p_booking_id::text)
  where id = p_booking_id and payment_status = 'pending';
  return private.mark_paid(p_booking_id, 'mock_pay_' || p_booking_id::text);
end;
$$;

revoke all on function public.confirm_mock_payment(uuid) from public, anon;
grant execute on function public.confirm_mock_payment(uuid) to authenticated;

-- Operator confirms a paid booking happened (or was a no-show). Completion verifies the trekker's
-- log for that trek with this operator, which makes their review count.
create function public.set_booking_completion(p_booking_id uuid, p_status public.completion_status)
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
    if log_id is null then
      insert into public.trek_logs (
        user_id, trek_id, operator_id, start_date, end_date, max_altitude_m, evidence_type, booking_id,
        verification_status, verified_by, verified_at
      )
      values (
        booking.user_id, booking.trek_id, booking.operator_id, booking.start_date, booking.end_date,
        booking.max_altitude_m, 'booking', p_booking_id, 'verified', uid, now()
      );
    else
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

revoke all on function public.set_booking_completion(uuid, public.completion_status) from public, anon;
grant execute on function public.set_booking_completion(uuid, public.completion_status) to authenticated;

-- Admins may remove unpaid bookings and test-mode (mock) bookings; real paid bookings are kept.
create policy bookings_delete on public.bookings for delete to authenticated
  using ((select private.is_admin()) and (payment_status <> 'paid' or provider = 'mock'));

-- Seats held by a deleted booking go back on sale.
create function private.release_deleted_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.payment_status = 'paid' or (old.payment_status = 'pending' and old.hold_expires_at > now()) then
    update public.batches ba
    set seats_left = least(ba.seats_total, ba.seats_left + old.trekkers_count)
    where ba.id = old.batch_id;
  end if;
  return null;
end;
$$;

create trigger release_deleted_booking after delete on public.bookings
  for each row execute function private.release_deleted_booking();
