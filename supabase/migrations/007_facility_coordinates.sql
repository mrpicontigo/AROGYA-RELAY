-- Populate only with verified facility locations; NULL means location unknown.
alter table public.facilities add column if not exists latitude double precision check (latitude between -90 and 90);
alter table public.facilities add column if not exists longitude double precision check (longitude between -180 and 180);
