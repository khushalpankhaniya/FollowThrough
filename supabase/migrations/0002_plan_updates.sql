-- FollowThrough migration 0002: align schema with updated PLAN.md
-- Adds: tasks.parent_id, tasks.move_count, routine_schedules 'flexible',
-- routine_logs 'partial', daily_plans 'rest' and note.

alter table public.tasks
  add column if not exists parent_id uuid references public.tasks(id) on delete set null,
  add column if not exists move_count int not null default 0 check (move_count >= 0);

alter table public.routine_schedules
  drop constraint if exists routine_schedules_kind_check;

alter table public.routine_schedules
  add constraint routine_schedules_kind_check
  check (kind in ('daily','weekdays','every_n_days','times_per_week','weekly','monthly','flexible'));

alter table public.routine_logs
  drop constraint if exists routine_logs_status_check;

alter table public.routine_logs
  add constraint routine_logs_status_check
  check (status in ('completed','partial','skipped','moved'));

alter table public.daily_plans
  drop constraint if exists daily_plans_day_mode_check;

alter table public.daily_plans
  add constraint daily_plans_day_mode_check
  check (day_mode in ('normal','light','rest'));

alter table public.daily_plans
  add column if not exists note text not null default '';
