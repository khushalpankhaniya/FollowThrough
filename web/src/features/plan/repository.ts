import type { DayMode } from '../../domain/workload';
import { enqueueOutboxOp } from '../../lib/outbox';
import { getSupabaseClient } from '../../lib/supabase';
import type { Database } from '../../types/database';

export type DailyPlanRow = Database['public']['Tables']['daily_plans']['Row'];
export type DailyFocusRow = Database['public']['Tables']['daily_focus']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export const DEFAULT_PROFILE: ProfileRow = {
  id: '00000000-0000-0000-0000-000000000001',
  timezone: 'UTC',
  day_capacity_minutes: 180,
  week_starts_on: 1,
  theme: 'system',
  quiet_start: '22:00',
  quiet_end: '07:00',
  daily_plan_time: null,
  weekly_review_time: null,
  weekly_review_day: 0,
  updated_at: new Date().toISOString(),
};

export async function fetchProfile(): Promise<ProfileRow> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.from('profiles').select('*').limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? DEFAULT_PROFILE;
}

export async function fetchDailyPlans(): Promise<DailyPlanRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.from('daily_plans').select('*');
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchDailyFocus(): Promise<DailyFocusRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('daily_focus')
    .select('*')
    .order('position', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export function upsertDailyPlanOffline(plan: DailyPlanRow): void {
  enqueueOutboxOp({
    table: 'daily_plans',
    rowId: plan.plan_date,
    operation: 'upsert',
    payload: plan,
  });
}

export function setDayModeOffline(
  planDate: string,
  dayMode: DayMode,
  existing?: DailyPlanRow,
): DailyPlanRow {
  const next: DailyPlanRow = {
    plan_date: planDate,
    day_mode: dayMode,
    capacity_minutes: existing?.capacity_minutes ?? null,
    recovery_dismissed: existing?.recovery_dismissed ?? false,
    note: existing?.note ?? '',
  };
  upsertDailyPlanOffline(next);
  return next;
}

export function pinFocusOffline(row: DailyFocusRow): void {
  enqueueOutboxOp({
    table: 'daily_focus',
    rowId: `${row.plan_date}:${row.position}`,
    operation: 'upsert',
    payload: row,
  });
}

export function unpinFocusOffline(planDate: string, position: number): void {
  enqueueOutboxOp({
    table: 'daily_focus',
    rowId: `${planDate}:${position}`,
    operation: 'delete',
    payload: {},
  });
}
