-- FollowThrough migration 0003: enable single-user (no-auth) access policies
-- Fixes "new row violates row-level security policy" when using the publishable/anon key without login.

do $$
declare t text;
begin
  foreach t in array array[
    'profiles',
    'lists',
    'tasks',
    'routines',
    'routine_schedules',
    'routine_logs',
    'daily_plans',
    'daily_focus',
    'weekly_reviews',
    'task_history'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('drop policy if exists own_read on public.%I', t);
    execute format('drop policy if exists single_user_all on public.%I', t);
    execute format('drop policy if exists single_user_read on public.%I', t);

    if t = 'task_history' then
      execute format('grant select on public.%I to anon, authenticated', t);
      execute format('create policy single_user_read on public.%I for select to anon, authenticated using (true)', t);
    else
      execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
      execute format('create policy single_user_all on public.%I for all to anon, authenticated using (true) with check (true)', t);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
