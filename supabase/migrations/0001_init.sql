-- FollowThrough initial schema (single-user mode, no auth)

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create table if not exists public.profiles (
  id uuid primary key default '00000000-0000-0000-0000-000000000001'::uuid,
  timezone text not null default 'UTC',
  day_capacity_minutes int not null default 180 check (day_capacity_minutes between 0 and 1440),
  week_starts_on smallint not null default 1 check (week_starts_on between 0 and 6),
  theme text not null default 'system' check (theme in ('system','light','dark')),
  quiet_start time not null default '22:00',
  quiet_end time not null default '07:00',
  daily_plan_time time,          -- null = off
  weekly_review_time time,       -- null = off
  weekly_review_day smallint not null default 0 check (weekly_review_day between 0 and 6),
  updated_at timestamptz not null default now()
);

create table if not exists public.lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  color text,
  icon text,
  sort_order int not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  list_id uuid references public.lists(id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 200),
  notes text,
  status text not null default 'open' check (status in ('open','completed','skipped')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  scheduled_date date,
  scheduled_time time,
  reminder_at timestamp,         -- local wall-clock time
  duration_minutes int check (duration_minutes between 1 and 1440),
  checklist jsonb not null default '[]' check (jsonb_typeof(checklist) = 'array'),
  completed_at timestamptz,
  archived_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (scheduled_time is null or scheduled_date is not null)
);

create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  list_id uuid references public.lists(id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 200),
  notes text,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  scheduled_time time,
  reminder_time time,
  duration_minutes int check (duration_minutes between 1 and 1440),
  paused_at timestamptz,
  archived_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per schedule version, so editing never rewrites the past.
create table if not exists public.routine_schedules (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.routines(id) on delete cascade,
  effective_from date not null,
  kind text not null check (kind in ('daily','weekdays','every_n_days','times_per_week','weekly','monthly')),
  weekdays smallint[] check (weekdays <@ array[0,1,2,3,4,5,6]::smallint[]),  -- 0 = Sunday
  interval_days int check (interval_days between 2 and 365),
  times_per_week int check (times_per_week between 1 and 21),
  month_day int check (month_day between 1 and 31),
  unique (routine_id, effective_from),
  check (kind not in ('weekdays','weekly') or coalesce(cardinality(weekdays),0) > 0),
  check (kind <> 'every_n_days' or interval_days is not null),
  check (kind <> 'times_per_week' or times_per_week is not null),
  check (kind <> 'monthly' or month_day is not null)
);

create table if not exists public.routine_logs (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.routines(id) on delete cascade,
  occurrence_date date not null,
  seq smallint not null default 1 check (seq >= 1),  -- 2nd session same day = 2
  status text not null check (status in ('completed','skipped','moved')),
  moved_to date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (routine_id, occurrence_date, seq),
  check ((status = 'moved') = (moved_to is not null))
);

create table if not exists public.daily_plans (
  plan_date date primary key,
  day_mode text not null default 'normal' check (day_mode in ('normal','light')),
  capacity_minutes int check (capacity_minutes between 0 and 1440),
  recovery_dismissed boolean not null default false
);

create table if not exists public.daily_focus (
  plan_date date not null,
  position smallint not null check (position between 1 and 3),
  task_id uuid references public.tasks(id) on delete cascade,
  routine_id uuid references public.routines(id) on delete cascade,
  primary key (plan_date, position),
  check (num_nonnulls(task_id, routine_id) = 1)
);

create table if not exists public.weekly_reviews (
  week_start date primary key,
  note text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.task_history (
  id bigint generated always as identity primary key,
  task_id uuid not null,
  old_state jsonb,
  new_state jsonb not null,
  created_at timestamptz not null default now()
);

-- History is written only by this trigger.
create or replace function public.log_task_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_history(task_id, new_state)
    values (new.id, to_jsonb(new));
  elsif (old.status, old.scheduled_date, old.scheduled_time, old.archived_at, old.deleted_at,
         old.title, old.duration_minutes)
    is distinct from
        (new.status, new.scheduled_date, new.scheduled_time, new.archived_at, new.deleted_at,
         new.title, new.duration_minutes) then
    insert into public.task_history(task_id, old_state, new_state)
    values (new.id, to_jsonb(old), to_jsonb(new));
  end if;
  return new;
end $$;

drop trigger if exists tasks_history on public.tasks;
create trigger tasks_history after insert or update on public.tasks
for each row execute function public.log_task_change();

do $$
declare t text;
begin
  foreach t in array array['profiles','lists','tasks','routines','weekly_reviews'] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

create index if not exists tasks_date_idx on public.tasks(scheduled_date) where deleted_at is null;
create index if not exists routines_active_idx on public.routines(id) where deleted_at is null;
create index if not exists logs_date_idx on public.routine_logs(occurrence_date);
create index if not exists history_task_idx on public.task_history(task_id, created_at desc);

-- Seed default single-user profile row if not present
insert into public.profiles (id)
values ('00000000-0000-0000-0000-000000000001'::uuid)
on conflict (id) do nothing;
