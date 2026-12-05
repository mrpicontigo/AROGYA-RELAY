-- Explicit Data API privileges for projects without automatic grants.
-- RLS continues to decide which rows an authenticated user can access.
grant usage on schema public to authenticated;
grant select on public.facilities, public.profiles, public.inventory,
  public.cases, public.facility_requests, public.snake_photo_reviews,
  public.snake_witness_observations, public.asha_snake_reviews to authenticated;
grant insert on public.inventory, public.cases, public.facility_requests,
  public.snake_photo_reviews, public.snake_witness_observations to authenticated;
grant update on public.facilities, public.profiles, public.inventory,
  public.cases, public.facility_requests, public.snake_photo_reviews to authenticated;
-- Internal notification bookkeeping is accessible only to backend service role.
revoke all on public.telegram_alert_attempts from anon, authenticated;
grant select, insert on public.telegram_alert_attempts to service_role;

-- The original case and request policies query one another, causing Postgres
-- infinite-recursion errors. Helpers run with their owner's privileges and
-- return only a boolean about the current caller's facility or identity.
create or replace function public.case_has_current_facility_request(p_case_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.current_user_role() in ('hospital_staff', 'blood_centre_staff') and exists (
    select 1 from public.facility_requests r
    where r.case_id = p_case_id
      and public.current_user_facility_id() is not null
      and public.current_user_facility_id() in (r.target_facility_id, r.requesting_facility_id)
  );
$$;

create or replace function public.case_is_owned_or_treated(p_case_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.cases c where c.id = p_case_id and (
      (public.current_user_role() = 'asha' and (c.created_by = auth.uid() or c.assigned_asha_id = auth.uid()))
      or (public.current_user_role() = 'hospital_staff' and public.current_user_facility_id() is not null and c.treating_hospital_id = public.current_user_facility_id())
    )
  );
$$;

create or replace function public.case_has_snake_photo(p_case_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select public.current_user_role() = 'snake_reviewer' and exists (
    select 1 from public.snake_photo_reviews r where r.case_id = p_case_id
  );
$$;
revoke all on function public.case_has_current_facility_request(uuid) from public, anon;
revoke all on function public.case_is_owned_or_treated(uuid) from public, anon;
revoke all on function public.case_has_snake_photo(uuid) from public, anon;
grant execute on function public.case_has_current_facility_request(uuid), public.case_is_owned_or_treated(uuid), public.case_has_snake_photo(uuid) to authenticated;

drop policy if exists "cases_select_scoped" on public.cases;
create policy "cases_select_scoped" on public.cases for select to authenticated using (
  (public.current_user_role() = 'asha' and (created_by = auth.uid() or assigned_asha_id = auth.uid()))
  or (public.current_user_role() = 'hospital_staff' and (
    treating_hospital_id = public.current_user_facility_id()
    or district = public.current_user_district()
    or public.case_has_current_facility_request(id)))
  or (public.current_user_role() = 'blood_centre_staff' and public.case_has_current_facility_request(id))
  or (public.current_user_role() = 'snake_reviewer' and case_type = 'snakebite' and public.case_has_snake_photo(id))
);

drop policy if exists "facility_requests_select_scoped" on public.facility_requests;
create policy "facility_requests_select_scoped" on public.facility_requests for select to authenticated using (
  (public.current_user_role() = 'asha' and public.case_is_owned_or_treated(case_id))
  or (public.current_user_role() = 'hospital_staff' and (
    target_facility_id = public.current_user_facility_id()
    or requesting_facility_id = public.current_user_facility_id()
    or public.case_is_owned_or_treated(case_id)))
  or (public.current_user_role() = 'blood_centre_staff' and target_facility_id = public.current_user_facility_id())
);
