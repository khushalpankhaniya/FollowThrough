import { enqueueOutboxOp } from '../../lib/outbox';
import { getSupabaseClient } from '../../lib/supabase';
import type { Database } from '../../types/database';

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type DailyPlanRow = Database['public']['Tables']['daily_plans']['Row'];
export type DailyFocusRow = Database['public']['Tables']['daily_focus']['Row'];

export const SINGLE_PROFILE_ID = '00000000-0000-0000-0000-000000000001';

export async function fetchProfile(): Promise<ProfileRow | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', SINGLE_PROFILE_ID)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchDailyPlans(): Promise<DailyPlanRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('daily_plans')
    .select('*')
    .order('plan_date', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchDailyFocus(): Promise<DailyFocusRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('daily_focus')
    .select('*')
    .order('plan_date', { ascending: false })
    .order('position', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export function upsertProfileOffline(patch: Partial<ProfileRow>): void {
  enqueueOutboxOp({
    table: 'profiles',
    rowId: SINGLE_PROFILE_ID,
    operation: 'upsert',
    payload: {
      id: SINGLE_PROFILE_ID,
      ...patch,
      updated_at: new Date().toISOString(),
    },
  });
}

export function upsertDailyPlanOffline(plan: DailyPlanRow): void {
  enqueueOutboxOp({
    table: 'daily_plans',
    rowId: plan.plan_date,
    operation: 'upsert',
    payload: plan as unknown as Record<string, unknown>,
  });
}

export function upsertDailyFocusOffline(row: DailyFocusRow): void {
  enqueueOutboxOp({
    table: 'daily_focus',
    rowId: `${row.plan_date}:${row.position}`,
    operation: 'upsert',
    payload: row as unknown as Record<string, unknown>,
  });
}

export function deleteDailyFocusOffline(planDate: string, position: number): void {
  enqueueOutboxOp({
    table: 'daily_focus',
    rowId: `${planDate}:${position}`,
    operation: 'delete',
    payload: { plan_date: planDate, position },
  });
}
