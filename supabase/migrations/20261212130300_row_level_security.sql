-- Row Level Security on every table. Rows readable by the public are listed first in each block.
-- auth.uid() and helper calls are wrapped in (select ...) so Postgres evaluates them once per query.

do $$
declare
  t text;
begin
  for t in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- regions --------------------------------------------------------------------
create policy regions_select on public.regions for select to anon, authenticated using (true);
create policy regions_insert on public.regions for insert to authenticated
  with check ((select private.is_admin()));
create policy regions_update on public.regions for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy regions_delete on public.regions for delete to authenticated
  using ((select private.is_admin()));

-- profiles (rows created by the signup trigger) -------------------------------
create policy profiles_select on public.profiles for select to anon, authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()))
  with check (user_id = (select auth.uid()) or (select private.is_admin()));

-- user_roles -------------------------------------------------------------------
create policy user_roles_select on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy user_roles_insert on public.user_roles for insert to authenticated
  with check ((select private.is_admin()));
create policy user_roles_update on public.user_roles for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy user_roles_delete on public.user_roles for delete to authenticated
  using ((select private.is_admin()));

-- operators ----------------------------------------------------------------------
create policy operators_select on public.operators for select to anon, authenticated using (true);
create policy operators_insert on public.operators for insert to authenticated
  with check ((select private.is_staff()));
create policy operators_update on public.operators for update to authenticated
  using ((select private.is_staff()) or (select private.is_operator_admin(id)))
  with check ((select private.is_staff()) or (select private.is_operator_admin(id)));
create policy operators_delete on public.operators for delete to authenticated
  using ((select private.is_admin()));

create policy operator_regions_select on public.operator_regions for select to anon, authenticated using (true);
create policy operator_regions_insert on public.operator_regions for insert to authenticated
  with check ((select private.is_staff()) or (select private.is_operator_admin(operator_id)));
create policy operator_regions_delete on public.operator_regions for delete to authenticated
  using ((select private.is_staff()) or (select private.is_operator_admin(operator_id)));

create policy operator_safety_select on public.operator_safety for select to anon, authenticated using (true);
create policy operator_safety_insert on public.operator_safety for insert to authenticated
  with check ((select private.is_staff()) or (select private.is_operator_admin(operator_id)));
create policy operator_safety_update on public.operator_safety for update to authenticated
  using ((select private.is_staff()) or (select private.is_operator_admin(operator_id)))
  with check ((select private.is_staff()) or (select private.is_operator_admin(operator_id)));
create policy operator_safety_delete on public.operator_safety for delete to authenticated
  using ((select private.is_admin()));

create policy batches_select on public.batches for select to anon, authenticated using (true);
create policy batches_insert on public.batches for insert to authenticated
  with check ((select private.is_staff()) or (select private.is_operator_admin(operator_id)));
create policy batches_update on public.batches for update to authenticated
  using ((select private.is_staff()) or (select private.is_operator_admin(operator_id)))
  with check ((select private.is_staff()) or (select private.is_operator_admin(operator_id)));
create policy batches_delete on public.batches for delete to authenticated
  using ((select private.is_staff()) or (select private.is_operator_admin(operator_id)));

-- Bookings are written only by server-side functions (milestone 6).
create policy bookings_select on public.bookings for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_staff())
    or private.is_operator_admin_of_batch(batch_id)
  );

-- treks ----------------------------------------------------------------------------
create policy treks_select on public.treks for select to anon, authenticated
  using (
    status = 'published'
    or created_by = (select auth.uid())
    or (select private.can_moderate_content())
  );
-- Verified trekkers may start drafts; publishing goes through review.
create policy treks_insert on public.treks for insert to authenticated
  with check (
    (select private.is_staff())
    or (
      (select private.tier_at_least('verified_trekker'))
      and created_by = (select auth.uid())
      and status = 'draft'
    )
  );
create policy treks_update on public.treks for update to authenticated
  using (
    (select private.can_moderate_content())
    or (created_by = (select auth.uid()) and status = 'draft')
  )
  with check (
    (select private.can_moderate_content())
    or (created_by = (select auth.uid()) and status = 'draft')
  );
create policy treks_delete on public.treks for delete to authenticated
  using ((select private.is_admin()));

-- Child rows are visible when the parent trek is visible (the subquery applies treks RLS).
create policy trek_days_select on public.trek_days for select to anon, authenticated
  using (exists (select 1 from public.treks t where t.id = trek_id));
create policy trek_days_insert on public.trek_days for insert to authenticated
  with check (private.can_edit_trek(trek_id));
create policy trek_days_update on public.trek_days for update to authenticated
  using (private.can_edit_trek(trek_id)) with check (private.can_edit_trek(trek_id));
create policy trek_days_delete on public.trek_days for delete to authenticated
  using (private.can_edit_trek(trek_id));

create policy trek_revisions_select on public.trek_revisions for select to authenticated
  using (editor_id = (select auth.uid()) or (select private.can_moderate_content()));
create policy trek_revisions_insert on public.trek_revisions for insert to authenticated
  with check (
    editor_id = (select auth.uid())
    and status = 'pending'
    and reviewer_id is null
    and (select private.tier_at_least('verified_trekker'))
  );
create policy trek_revisions_update on public.trek_revisions for update to authenticated
  using ((select private.can_moderate_content()))
  with check ((select private.can_moderate_content()));
create policy trek_revisions_delete on public.trek_revisions for delete to authenticated
  using ((editor_id = (select auth.uid()) and status = 'pending') or (select private.is_staff()));

create policy gpx_tracks_select on public.gpx_tracks for select to anon, authenticated
  using (exists (select 1 from public.treks t where t.id = trek_id));
create policy gpx_tracks_insert on public.gpx_tracks for insert to authenticated
  with check (
    uploader_id = (select auth.uid())
    and verified = false
    and (select private.tier_at_least('verified_trekker'))
  );
create policy gpx_tracks_update on public.gpx_tracks for update to authenticated
  using ((select private.can_moderate_content()))
  with check ((select private.can_moderate_content()));
create policy gpx_tracks_delete on public.gpx_tracks for delete to authenticated
  using ((uploader_id = (select auth.uid()) and verified = false) or (select private.is_staff()));

create policy media_select on public.media for select to anon, authenticated
  using (exists (select 1 from public.treks t where t.id = trek_id));
create policy media_insert on public.media for insert to authenticated
  with check (uploader_id = (select auth.uid()) and (select private.tier_at_least('trekker')));
create policy media_update on public.media for update to authenticated
  using (uploader_id = (select auth.uid()) or (select private.is_staff()))
  with check (uploader_id = (select auth.uid()) or (select private.is_staff()));
create policy media_delete on public.media for delete to authenticated
  using (uploader_id = (select auth.uid()) or (select private.is_staff()));

-- gear -------------------------------------------------------------------------------
create policy gear_items_select on public.gear_items for select to anon, authenticated using (true);
create policy gear_items_insert on public.gear_items for insert to authenticated
  with check ((select private.is_staff()));
create policy gear_items_update on public.gear_items for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy gear_items_delete on public.gear_items for delete to authenticated
  using ((select private.is_staff()));

create policy trek_gear_select on public.trek_gear for select to anon, authenticated
  using (exists (select 1 from public.treks t where t.id = trek_id));
create policy trek_gear_insert on public.trek_gear for insert to authenticated
  with check (private.can_edit_trek(trek_id));
create policy trek_gear_update on public.trek_gear for update to authenticated
  using (private.can_edit_trek(trek_id)) with check (private.can_edit_trek(trek_id));
create policy trek_gear_delete on public.trek_gear for delete to authenticated
  using (private.can_edit_trek(trek_id));

create policy gear_partners_select on public.gear_partners for select to anon, authenticated using (true);
create policy gear_partners_insert on public.gear_partners for insert to authenticated
  with check ((select private.is_staff()));
create policy gear_partners_update on public.gear_partners for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy gear_partners_delete on public.gear_partners for delete to authenticated
  using ((select private.is_staff()));

-- Outbound clicks are recorded server-side (milestone 8); only staff read them.
create policy gear_clicks_select on public.gear_clicks for select to authenticated
  using ((select private.is_staff()));

-- logbook and certifications (guard_verification trigger controls status columns) ---------
create policy trek_logs_select on public.trek_logs for select to anon, authenticated using (true);
create policy trek_logs_insert on public.trek_logs for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy trek_logs_update on public.trek_logs for update to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()))
  with check (user_id = (select auth.uid()) or (select private.is_staff()));
create policy trek_logs_delete on public.trek_logs for delete to authenticated
  using (
    (user_id = (select auth.uid()) and verification_status <> 'verified')
    or (select private.is_staff())
  );

create policy certifications_select on public.certifications for select to anon, authenticated
  using (
    verification_status = 'verified'
    or user_id = (select auth.uid())
    or (select private.is_staff())
  );
create policy certifications_insert on public.certifications for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy certifications_update on public.certifications for update to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()))
  with check (user_id = (select auth.uid()) or (select private.is_staff()));
create policy certifications_delete on public.certifications for delete to authenticated
  using (
    (user_id = (select auth.uid()) and verification_status <> 'verified')
    or (select private.is_staff())
  );

-- reviews: must reference the author's own trek log or booking ---------------------------
create policy reviews_select on public.reviews for select to anon, authenticated using (true);
create policy reviews_insert on public.reviews for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      exists (select 1 from public.trek_logs l where l.id = trek_log_id and l.user_id = (select auth.uid()))
      or exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = (select auth.uid()))
    )
  );
create policy reviews_update on public.reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reviews_delete on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

-- community ------------------------------------------------------------------------------
create policy questions_select on public.questions for select to anon, authenticated using (true);
create policy questions_insert on public.questions for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy questions_update on public.questions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy questions_delete on public.questions for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy answers_select on public.answers for select to anon, authenticated using (true);
create policy answers_insert on public.answers for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy answers_update on public.answers for update to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.can_moderate_content())
    or exists (select 1 from public.questions q where q.id = question_id and q.user_id = (select auth.uid()))
  )
  with check (
    user_id = (select auth.uid())
    or (select private.can_moderate_content())
    or exists (select 1 from public.questions q where q.id = question_id and q.user_id = (select auth.uid()))
  );
create policy answers_delete on public.answers for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy condition_reports_select on public.condition_reports for select to anon, authenticated using (true);
create policy condition_reports_insert on public.condition_reports for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy condition_reports_delete on public.condition_reports for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy saved_treks_select on public.saved_treks for select to authenticated
  using (user_id = (select auth.uid()));
create policy saved_treks_insert on public.saved_treks for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy saved_treks_delete on public.saved_treks for delete to authenticated
  using (user_id = (select auth.uid()));

create policy reports_select on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select private.is_staff()));
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open' and resolved_by is null);
create policy reports_update on public.reports for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- Written only by triggers.
create policy audit_log_select on public.audit_log for select to authenticated
  using ((select private.is_staff()));
