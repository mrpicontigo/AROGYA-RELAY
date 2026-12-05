-- Arogya Relay: Row-Level Security & Private Storage Policies

-- Helper functions (SECURITY DEFINER avoids recursive RLS lookups on profiles)
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_facility_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select facility_id from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_district()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select district from public.profiles where id = auth.uid();
$$;

-- Enable RLS on all tables
alter table public.facilities enable row level security;
alter table public.profiles enable row level security;
alter table public.inventory enable row level security;
alter table public.cases enable row level security;
alter table public.facility_requests enable row level security;
alter table public.snake_photo_reviews enable row level security;

-- PROFILES
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "profiles_update_own_safe" on public.profiles;
create policy "profiles_update_own_safe"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.current_user_role()
    and facility_id is not distinct from public.current_user_facility_id()
  );

-- FACILITIES
drop policy if exists "facilities_select_authenticated" on public.facilities;
create policy "facilities_select_authenticated"
  on public.facilities for select
  to authenticated
  using (true);

drop policy if exists "facilities_update_authorized_staff" on public.facilities;
create policy "facilities_update_authorized_staff"
  on public.facilities for update
  to authenticated
  using (
    public.current_user_role() in ('hospital_staff', 'blood_centre_staff')
    and id = public.current_user_facility_id()
  )
  with check (
    public.current_user_role() in ('hospital_staff', 'blood_centre_staff')
    and id = public.current_user_facility_id()
  );

-- INVENTORY
drop policy if exists "inventory_select_authenticated" on public.inventory;
create policy "inventory_select_authenticated"
  on public.inventory for select
  to authenticated
  using (true);

drop policy if exists "inventory_insert_authorized_staff" on public.inventory;
create policy "inventory_insert_authorized_staff"
  on public.inventory for insert
  to authenticated
  with check (
    public.current_user_role() in ('hospital_staff', 'blood_centre_staff')
    and facility_id = public.current_user_facility_id()
  );

drop policy if exists "inventory_update_authorized_staff" on public.inventory;
create policy "inventory_update_authorized_staff"
  on public.inventory for update
  to authenticated
  using (
    public.current_user_role() in ('hospital_staff', 'blood_centre_staff')
    and facility_id = public.current_user_facility_id()
  )
  with check (
    public.current_user_role() in ('hospital_staff', 'blood_centre_staff')
    and facility_id = public.current_user_facility_id()
  );

-- CASES
drop policy if exists "cases_select_scoped" on public.cases;
create policy "cases_select_scoped"
  on public.cases for select
  to authenticated
  using (
    (public.current_user_role() = 'asha' and (created_by = auth.uid() or assigned_asha_id = auth.uid()))
    or (
      public.current_user_role() = 'hospital_staff'
      and (
        treating_hospital_id = public.current_user_facility_id()
        or district = public.current_user_district()
        or exists (
          select 1 from public.facility_requests fr
          where fr.case_id = cases.id
            and (fr.target_facility_id = public.current_user_facility_id()
                 or fr.requesting_facility_id = public.current_user_facility_id())
        )
      )
    )
    or (
      public.current_user_role() = 'blood_centre_staff'
      and exists (
        select 1 from public.facility_requests fr
        where fr.case_id = cases.id
          and fr.target_facility_id = public.current_user_facility_id()
      )
    )
    or (
      public.current_user_role() = 'snake_reviewer'
      and case_type = 'snakebite'
      and exists (
        select 1 from public.snake_photo_reviews spr
        where spr.case_id = cases.id
      )
    )
  );

drop policy if exists "cases_insert_asha_or_hospital" on public.cases;
create policy "cases_insert_asha_or_hospital"
  on public.cases for insert
  to authenticated
  with check (
    public.current_user_role() in ('asha', 'hospital_staff')
    and created_by = auth.uid()
  );

drop policy if exists "cases_update_asha_or_hospital" on public.cases;
create policy "cases_update_asha_or_hospital"
  on public.cases for update
  to authenticated
  using (
    (public.current_user_role() = 'asha' and (created_by = auth.uid() or assigned_asha_id = auth.uid()))
    or (public.current_user_role() = 'hospital_staff' and district = public.current_user_district())
  )
  with check (
    (public.current_user_role() = 'asha' and (created_by = auth.uid() or assigned_asha_id = auth.uid()))
    or (public.current_user_role() = 'hospital_staff' and district = public.current_user_district())
  );

-- FACILITY REQUESTS
drop policy if exists "facility_requests_select_scoped" on public.facility_requests;
create policy "facility_requests_select_scoped"
  on public.facility_requests for select
  to authenticated
  using (
    (
      public.current_user_role() = 'asha'
      and exists (
        select 1 from public.cases c
        where c.id = facility_requests.case_id
          and (c.created_by = auth.uid() or c.assigned_asha_id = auth.uid())
      )
    )
    or (
      public.current_user_role() = 'hospital_staff'
      and (
        target_facility_id = public.current_user_facility_id()
        or requesting_facility_id = public.current_user_facility_id()
        or exists (
          select 1 from public.cases c
          where c.id = facility_requests.case_id
            and c.treating_hospital_id = public.current_user_facility_id()
        )
      )
    )
    or (
      public.current_user_role() = 'blood_centre_staff'
      and target_facility_id = public.current_user_facility_id()
    )
  );

drop policy if exists "facility_requests_insert_scoped" on public.facility_requests;
create policy "facility_requests_insert_scoped"
  on public.facility_requests for insert
  to authenticated
  with check (
    requested_by = auth.uid()
    and (
      (
        request_type = 'antivenom_receiving'
        and public.current_user_role() = 'asha'
        and exists (
          select 1 from public.cases c
          where c.id = facility_requests.case_id
            and (c.created_by = auth.uid() or c.assigned_asha_id = auth.uid())
        )
      )
      or (
        request_type = 'blood_supply'
        and public.current_user_role() = 'hospital_staff'
        and requesting_facility_id = public.current_user_facility_id()
      )
    )
  );

drop policy if exists "facility_requests_update_target_staff" on public.facility_requests;
create policy "facility_requests_update_target_staff"
  on public.facility_requests for update
  to authenticated
  using (
    public.current_user_role() in ('hospital_staff', 'blood_centre_staff')
    and target_facility_id = public.current_user_facility_id()
  )
  with check (
    public.current_user_role() in ('hospital_staff', 'blood_centre_staff')
    and target_facility_id = public.current_user_facility_id()
  );

-- Allow requester (ASHA or requesting hospital) to mark a pending request as unanswered once overdue
create or replace function public.mark_request_unanswered(p_request_id uuid)
returns public.facility_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.facility_requests;
  v_role text;
  v_fac uuid;
begin
  v_role := public.current_user_role();
  v_fac := public.current_user_facility_id();

  select * into v_req from public.facility_requests where id = p_request_id;
  if not found then
    raise exception 'Request not found';
  end if;

  if v_req.status <> 'pending' then
    return v_req;
  end if;

  if v_role = 'asha' then
    if not exists (
      select 1 from public.cases c
      where c.id = v_req.case_id and (c.created_by = auth.uid() or c.assigned_asha_id = auth.uid())
    ) then
      raise exception 'Not authorized';
    end if;
  elsif v_role = 'hospital_staff' then
    if v_req.requesting_facility_id is distinct from v_fac then
      raise exception 'Not authorized';
    end if;
  else
    raise exception 'Not authorized';
  end if;

  update public.facility_requests
  set status = 'unanswered',
      response_note = coalesce(response_note, 'No response within expected window'),
      responded_at = now()
  where id = p_request_id
  returning * into v_req;

  return v_req;
end;
$$;

-- SNAKE PHOTO REVIEWS
drop policy if exists "snake_reviews_select_scoped" on public.snake_photo_reviews;
create policy "snake_reviews_select_scoped"
  on public.snake_photo_reviews for select
  to authenticated
  using (
    public.current_user_role() = 'snake_reviewer'
    or (
      public.current_user_role() = 'asha'
      and (
        uploaded_by = auth.uid()
        or exists (
          select 1 from public.cases c
          where c.id = snake_photo_reviews.case_id
            and (c.created_by = auth.uid() or c.assigned_asha_id = auth.uid())
        )
      )
    )
  );

drop policy if exists "snake_reviews_insert_asha" on public.snake_photo_reviews;
create policy "snake_reviews_insert_asha"
  on public.snake_photo_reviews for insert
  to authenticated
  with check (
    public.current_user_role() = 'asha'
    and uploaded_by = auth.uid()
    and safety_acknowledged = true
    and published_to_asha = false
    and review_status = 'pending'
    and exists (
      select 1 from public.cases c
      where c.id = snake_photo_reviews.case_id
        and (c.created_by = auth.uid() or c.assigned_asha_id = auth.uid())
    )
  );

drop policy if exists "snake_reviews_update_reviewer" on public.snake_photo_reviews;
create policy "snake_reviews_update_reviewer"
  on public.snake_photo_reviews for update
  to authenticated
  using (public.current_user_role() = 'snake_reviewer')
  with check (public.current_user_role() = 'snake_reviewer');

-- Guard: Prevent ASHA from reading ai_suggestion before/without reviewer role via secure view or trigger
-- Note: In addition to UI separation, expose a helper view for ASHA that omits AI suggestion fields.
create or replace view public.asha_snake_reviews as
select
  id,
  case_id,
  uploaded_by,
  storage_path,
  safety_acknowledged,
  case when published_to_asha then reviewer_result else null end as reviewer_result,
  case when published_to_asha then reviewer_note else null end as reviewer_note,
  review_status,
  published_to_asha,
  reviewed_at,
  created_at
from public.snake_photo_reviews;

-- PRIVATE STORAGE BUCKET FOR SNAKE PHOTOS
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'snake-photos',
  'snake-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "snake_photos_asha_upload" on storage.objects;
create policy "snake_photos_asha_upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'snake-photos'
    and public.current_user_role() = 'asha'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "snake_photos_private_read" on storage.objects;
create policy "snake_photos_private_read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'snake-photos'
    and (
      public.current_user_role() = 'snake_reviewer'
      or (
        public.current_user_role() = 'asha'
        and (storage.foldername(name))[1] = auth.uid()::text
      )
    )
  );
