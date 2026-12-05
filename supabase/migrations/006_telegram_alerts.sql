-- One attempt per request. No patient information or Telegram credentials are stored here.
create table public.telegram_alert_attempts (
  request_id uuid primary key references public.facility_requests(id),
  attempted_at timestamptz not null default now()
);
alter table public.telegram_alert_attempts enable row level security;
