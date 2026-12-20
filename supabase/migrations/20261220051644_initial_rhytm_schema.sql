begin;
create table public.profiles (
  telegram_id bigint primary key check (telegram_id > 0),
  name text not null check (char_length(name) between 1 and 120),
  accent text not null default 'purple' check (accent in ('purple','blue','teal','rose','amber')),
  currency text not null default 'RUB' check (currency in ('RUB','USD','EUR')),
  created_at timestamptz not null default now()
);
create table public.habits (
  user_id bigint not null references public.profiles(telegram_id) on delete cascade,
  id uuid not null, title text not null check (char_length(title) between 1 and 120),
  icon text not null default 'check', created_at timestamptz not null default now(), primary key(user_id,id)
);
create table public.habit_logs (
  user_id bigint not null, id uuid not null, habit_id uuid not null, day date not null,
  created_at timestamptz not null default now(), primary key(user_id,id), unique(user_id,habit_id,day),
  foreign key(user_id,habit_id) references public.habits(user_id,id) on delete cascade
);
create table public.projects (
  user_id bigint not null references public.profiles(telegram_id) on delete cascade,
  id uuid not null, title text not null check (char_length(title) between 1 and 120), created_at timestamptz not null default now(), primary key(user_id,id)
);
create table public.tasks (
  user_id bigint not null references public.profiles(telegram_id) on delete cascade,
  id uuid not null, title text not null check (char_length(title) between 1 and 120), due_date date, priority text not null default 'normal' check(priority in ('low','normal','high')),
  project_id uuid, done boolean not null default false, completed_day date,
  created_at timestamptz not null default now(), primary key(user_id,id),
  foreign key(user_id,project_id) references public.projects(user_id,id) on delete set null (project_id),
  check (done = (completed_day is not null))
);
create table public.transactions (
  user_id bigint not null references public.profiles(telegram_id) on delete cascade,
  id uuid not null, title text not null check (char_length(title) between 1 and 120), kind text not null check(kind in ('income','expense')), category text not null check (char_length(category) between 1 and 80),
  amount numeric(12,2) not null check(amount > 0), day date not null, created_at timestamptz not null default now(), primary key(user_id,id)
);
create table public.budgets (
  user_id bigint not null references public.profiles(telegram_id) on delete cascade,
  id uuid not null, category text not null check (char_length(category) between 1 and 80), amount numeric(12,2) not null check(amount > 0),
  month date not null check(extract(day from month)=1), created_at timestamptz not null default now(), primary key(user_id,id), unique(user_id,category,month)
);
create table public.health_entries (
  user_id bigint not null references public.profiles(telegram_id) on delete cascade,
  id uuid not null, day date not null, water_ml integer not null default 0 check(water_ml between 0 and 15000),
  sleep_minutes integer not null default 0 check(sleep_minutes between 0 and 1440),
  steps integer not null default 0 check(steps between 0 and 200000), weight numeric(6,2) check(weight > 0),
  created_at timestamptz not null default now(), primary key(user_id,id), unique(user_id,day)
);
create table public.mood_entries (
  user_id bigint not null references public.profiles(telegram_id) on delete cascade,
  id uuid not null, day date not null, mood smallint not null check(mood between 1 and 5),
  note text not null default '' check(char_length(note)<=2000), created_at timestamptz not null default now(), primary key(user_id,id)
);
create table public.focus_sessions (
  user_id bigint not null references public.profiles(telegram_id) on delete cascade,
  id uuid not null, day date not null, minutes integer not null check(minutes between 1 and 180),
  title text not null default '' check(char_length(title)<=120), created_at timestamptz not null default now(), primary key(user_id,id)
);
create table public.goals (
  user_id bigint not null references public.profiles(telegram_id) on delete cascade,
  id uuid not null, title text not null check (char_length(title) between 1 and 120), progress integer not null default 0 check(progress between 0 and 100),
  due_date date, created_at timestamptz not null default now(), primary key(user_id,id)
);
create table public.milestones (
  user_id bigint not null, id uuid not null, goal_id uuid not null, title text not null check (char_length(title) between 1 and 120),
  done boolean not null default false, created_at timestamptz not null default now(), primary key(user_id,id),
  foreign key(user_id,goal_id) references public.goals(user_id,id) on delete cascade
);
create index habit_logs_user_day_idx on public.habit_logs(user_id,day);
create index tasks_project_idx on public.tasks(user_id,project_id);
create index transactions_user_day_idx on public.transactions(user_id,day);
create index mood_user_day_idx on public.mood_entries(user_id,day);
create index focus_user_day_idx on public.focus_sessions(user_id,day);
create index milestones_goal_idx on public.milestones(user_id,goal_id);
-- Telegram identity is validated in the Edge Function. No direct browser access.
do $$
declare t text;
begin
  foreach t in array array['profiles','habits','habit_logs','projects','tasks','transactions','budgets','health_entries','mood_entries','focus_sessions','goals','milestones'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from public, anon, authenticated',t);
    execute format('grant select,insert,update,delete on table public.%I to service_role',t);
  end loop;
end $$;
commit;
