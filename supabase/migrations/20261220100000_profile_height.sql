alter table public.profiles add column if not exists height_cm numeric(5,1) check (height_cm between 1 and 300);
