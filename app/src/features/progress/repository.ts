import { enqueueOutboxOp } from '../../lib/outbox';
import { getSupabaseClient } from '../../lib/supabase';
import type { Database } from '../../types/database';

export type WeeklyReviewRow = Database['public']['Tables']['weekly_reviews']['Row'];

export async function fetchWeeklyReviews(): Promise<WeeklyReviewRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('weekly_reviews')
    .select('*')
    .order('week_start', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export function upsertWeeklyReviewOffline(row: WeeklyReviewRow): void {
  enqueueOutboxOp({
    table: 'weekly_reviews',
    rowId: row.week_start,
    operation: 'upsert',
    payload: row as unknown as Record<string, unknown>,
  });
}
