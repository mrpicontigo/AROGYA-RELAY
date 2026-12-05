create table if not exists public.snake_witness_observations (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  witness_label text not null,
  status text not null check (status in ('species_match', 'not_sure', 'none_of_these')),
  selected_species_id text,
  selected_species text,
  observation_note text not null default '',
  submitted_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.snake_witness_observations enable row level security;

create unique index if not exists snake_witness_observation_case_label_idx
  on public.snake_witness_observations (case_id, witness_label);

create or replace function public.enforce_snake_witness_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    select count(*)
    from public.snake_witness_observations
    where case_id = new.case_id
  ) >= 5 then
    raise exception 'At most five witness observations are allowed';
  end if;

  if new.status = 'species_match' and
     (coalesce(new.selected_species_id, '') = '' or coalesce(new.selected_species, '') = '') then
    raise exception 'A selected reference species is required';
  end if;

  if new.status <> 'species_match' then
    new.selected_species_id := null;
    new.selected_species := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_snake_witness_limit on public.snake_witness_observations;
create trigger trg_enforce_snake_witness_limit
  before insert on public.snake_witness_observations
  for each row execute function public.enforce_snake_witness_limit();

drop trigger if exists trg_snake_witness_observations_updated_at on public.snake_witness_observations;
create trigger trg_snake_witness_observations_updated_at
  before update on public.snake_witness_observations
  for each row execute function public.set_updated_at();

drop policy if exists "snake_witness_select_asha_or_reviewer" on public.snake_witness_observations;
create policy "snake_witness_select_asha_or_reviewer"
  on public.snake_witness_observations for select
  to authenticated
  using (
    public.current_user_role() = 'snake_reviewer'
    or (
      public.current_user_role() = 'asha'
      and exists (
        select 1 from public.cases c
        where c.id = snake_witness_observations.case_id
          and (c.created_by = auth.uid() or c.assigned_asha_id = auth.uid())
      )
    )
  );

drop policy if exists "snake_witness_insert_asha" on public.snake_witness_observations;
create policy "snake_witness_insert_asha"
  on public.snake_witness_observations for insert
  to authenticated
  with check (
    public.current_user_role() = 'asha'
    and submitted_by = auth.uid()
    and exists (
      select 1 from public.cases c
      where c.id = snake_witness_observations.case_id
        and c.case_type = 'snakebite'
        and (c.created_by = auth.uid() or c.assigned_asha_id = auth.uid())
    )
  );

alter publication supabase_realtime add table public.snake_witness_observations;
