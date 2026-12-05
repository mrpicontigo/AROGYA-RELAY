alter table public.cases
  add column if not exists handover_summary text,
  add column if not exists handover_mode text check (handover_mode in ('ai', 'fallback')),
  add column if not exists handover_generated_at timestamptz;
