begin;
alter table public.profiles add column if not exists weight_kg numeric(6,2) check(weight_kg between 1 and 1000);
alter table public.profiles add column if not exists focus_notifications boolean not null default false;
update public.profiles p set weight_kg=(select h.weight from public.health_entries h where h.user_id=p.telegram_id and h.weight between 1 and 1000 order by h.day desc,h.created_at desc limit 1) where p.weight_kg is null;
alter table public.transactions add column if not exists currency text check(currency in ('RUB','USD','EUR'));
alter table public.budgets add column if not exists currency text check(currency in ('RUB','USD','EUR'));
-- Legacy source currency was not recorded. Preserve the numeric amount and initial meaning as displayed before this release.
update public.transactions t set currency=p.currency from public.profiles p where p.telegram_id=t.user_id and t.currency is null;
update public.budgets b set currency=p.currency from public.profiles p where p.telegram_id=b.user_id and b.currency is null;
alter table public.transactions alter column currency set default 'RUB',alter column currency set not null;
alter table public.budgets alter column currency set default 'RUB',alter column currency set not null;
create table if not exists public.focus_notifications (
  user_id bigint not null references public.profiles(telegram_id) on delete cascade,
  id uuid not null, due_at timestamptz not null, dispatched_at timestamptz, primary key(user_id,id)
);
alter table public.focus_notifications enable row level security;
revoke all on public.focus_notifications from public,anon,authenticated;
grant select,insert,update,delete on public.focus_notifications to service_role;
create index if not exists focus_notification_due_idx on public.focus_notifications(due_at) where dispatched_at is null;
commit;
