-- FollowThrough migration 0004: reminders & web push subscriptions
-- Preserves existing tasks.reminder_at and routines.reminder_time columns.

create table if not exists public.reminders (
  id uuid primary key,
  task_id uuid references public.tasks(id) on delete cascade,
  routine_id uuid references public.routines(id) on delete cascade,
  occurrence_date date,
  reminder_type text not null check (reminder_type in ('task', 'routine')),
  title text not null,
  scheduled_at timestamptz not null,
  timezone text not null default 'UTC',
  status text not null default 'pending' check (status in ('pending', 'sent', 'cancelled', 'failed')),
  read_at timestamptz,
  dismissed_at timestamptz,
  delivered_at timestamptz,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reminders_status_scheduled_idx
  on public.reminders (status, scheduled_at);

create unique index if not exists reminders_routine_occurrence_unique
  on public.reminders (routine_id, occurrence_date)
  where routine_id is not null and occurrence_date is not null and status <> 'cancelled';

create table if not exists public.push_subscriptions (
  id uuid primary key,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.reminders enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists single_user_all on public.reminders;
grant select, insert, update, delete on public.reminders to anon, authenticated;
create policy single_user_all on public.reminders
  for all to anon, authenticated using (true) with check (true);

drop policy if exists single_user_all on public.push_subscriptions;
grant select, insert, update, delete on public.push_subscriptions to anon, authenticated;
create policy single_user_all on public.push_subscriptions
  for all to anon, authenticated using (true) with check (true);

notify pgrst, 'reload schema';
