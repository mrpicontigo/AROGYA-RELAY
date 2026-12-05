-- Arogya Relay: Initial PostgreSQL Schema
-- District MVP: Snakebite coordination & Urgent Blood coordination

create extension if not exists "pgcrypto";

-- 1. Facilities (Hospitals & Blood Centres in the demo district)
create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  facility_type text not null check (facility_type in ('hospital', 'blood_centre')),
  district text not null,
  block_or_area text not null,
  phone text not null,
  snakebite_capable boolean not null default false,
  antivenom_available boolean not null default false,
  antivenom_vials_reported integer not null default 0 check (antivenom_vials_reported >= 0),
  receiving_capable boolean not null default false,
  antivenom_updated_at timestamptz,
  distance_order integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. User Profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('asha', 'hospital_staff', 'blood_centre_staff', 'snake_reviewer')),
  full_name text not null,
  phone text,
  district text not null default 'Sundargarh',
  facility_id uuid references public.facilities(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Inventory (Antivenom & Blood component stock reported by facilities)
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id) on delete cascade,
  item_category text not null check (item_category in ('antivenom', 'blood')),
  blood_group text check (blood_group in ('O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+')),
  component text check (component in ('packed_red_cells', 'platelets', 'plasma', 'whole_blood')),
  units_reported integer not null default 0 check (units_reported >= 0),
  available boolean not null default true,
  note text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint inventory_blood_fields_chk check (
    (item_category = 'antivenom' and blood_group is null and component is null)
    or
    (item_category = 'blood' and blood_group is not null and component is not null)
  )
);

create unique index if not exists inventory_blood_unique_idx
  on public.inventory (facility_id, blood_group, component)
  where item_category = 'blood';

create unique index if not exists inventory_antivenom_unique_idx
  on public.inventory (facility_id)
  where item_category = 'antivenom';

-- 4. Cases (Snakebite & Urgent Blood emergency coordination cases)
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  case_code text not null unique,
  case_type text not null check (case_type in ('snakebite', 'urgent_blood')),
  district text not null,
  village_or_landmark text not null,
  case_note text not null default '',
  created_by uuid not null references public.profiles(id) on delete restrict,
  assigned_asha_id uuid references public.profiles(id) on delete set null,
  treating_hospital_id uuid references public.facilities(id) on delete set null,
  requested_blood_group text check (requested_blood_group in ('O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+')),
  requested_component text check (requested_component in ('packed_red_cells', 'platelets', 'plasma', 'whole_blood')),
  requested_units integer check (requested_units > 0),
  status text not null default 'open' check (status in ('open', 'coordinating', 'resolved', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Facility Requests (Antivenom/receiving confirmation & Blood supply requests)
create table if not exists public.facility_requests (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  request_type text not null check (request_type in ('antivenom_receiving', 'blood_supply')),
  target_facility_id uuid not null references public.facilities(id) on delete restrict,
  requesting_facility_id uuid references public.facilities(id) on delete set null,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  requested_blood_group text check (requested_blood_group in ('O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+')),
  requested_component text check (requested_component in ('packed_red_cells', 'platelets', 'plasma', 'whole_blood')),
  requested_units integer check (requested_units > 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'declined', 'unanswered')),
  confirmed_antivenom boolean,
  confirmed_receiving boolean,
  confirmed_units integer check (confirmed_units >= 0),
  response_note text,
  responded_by uuid references public.profiles(id) on delete set null,
  requested_at timestamptz not null default now(),
  responded_at timestamptz,
  response_due_at timestamptz not null default (now() + interval '5 minutes'),
  updated_at timestamptz not null default now()
);

-- 6. Snake Photo Reviews (AI suggestions kept strictly separate from Reviewer published results)
create table if not exists public.snake_photo_reviews (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  storage_path text not null,
  safety_acknowledged boolean not null default false,
  -- Unverified AI / simulated suggestion (for reviewer screen only; never shown directly to ASHA)
  ai_suggestion text,
  ai_status text not null default 'not_requested' check (ai_status in ('not_requested', 'suggested', 'unable_to_identify', 'simulated', 'error')),
  ai_is_simulated boolean not null default false,
  ai_is_unverified boolean not null default true,
  ai_suggested_at timestamptz,
  -- Reviewer-authored identification (published to ASHA only when published_to_asha = true)
  reviewer_result text,
  reviewer_note text,
  review_status text not null default 'pending' check (review_status in ('pending', 'published')),
  published_to_asha boolean not null default false,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_facilities_updated_at on public.facilities;
create trigger trg_facilities_updated_at before update on public.facilities
  for each row execute function public.set_updated_at();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_cases_updated_at on public.cases;
create trigger trg_cases_updated_at before update on public.cases
  for each row execute function public.set_updated_at();

drop trigger if exists trg_facility_requests_updated_at on public.facility_requests;
create trigger trg_facility_requests_updated_at before update on public.facility_requests
  for each row execute function public.set_updated_at();

drop trigger if exists trg_snake_photo_reviews_updated_at on public.snake_photo_reviews;
create trigger trg_snake_photo_reviews_updated_at before update on public.snake_photo_reviews
  for each row execute function public.set_updated_at();

-- Enable Supabase Realtime for live cross-device updates
alter publication supabase_realtime add table public.facilities;
alter publication supabase_realtime add table public.inventory;
alter publication supabase_realtime add table public.cases;
alter publication supabase_realtime add table public.facility_requests;
alter publication supabase_realtime add table public.snake_photo_reviews;
