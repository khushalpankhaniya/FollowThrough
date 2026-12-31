import { enqueueOutboxOp } from '../../lib/outbox';
import { getSupabaseClient } from '../../lib/supabase';
import { createUuid } from '../../lib/uuid';
import type { Database } from '../../types/database';

export type ListRow = Database['public']['Tables']['lists']['Row'];

export async function fetchLists(): Promise<ListRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('lists')
    .select('*')
    .is('deleted_at', null)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export function createListOffline(
  name: string,
  sortOrder: number,
  color?: string | null,
): ListRow {
  const now = new Date().toISOString();
  const row: ListRow = {
    id: createUuid(),
    name: name.trim(),
    color: color || null,
    icon: null,
    sort_order: sortOrder,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  };

  enqueueOutboxOp({
    table: 'lists',
    rowId: row.id,
    operation: 'upsert',
    payload: row as unknown as Record<string, unknown>,
  });
  return row;
}

export function renameListOffline(id: string, name: string): void {
  enqueueOutboxOp({
    table: 'lists',
    rowId: id,
    operation: 'update',
    payload: { name: name.trim(), updated_at: new Date().toISOString() },
  });
}

export function updateListColorOffline(id: string, color: string | null): void {
  enqueueOutboxOp({
    table: 'lists',
    rowId: id,
    operation: 'update',
    payload: { color: color || null, updated_at: new Date().toISOString() },
  });
}

export function deleteListOffline(id: string): void {
  enqueueOutboxOp({
    table: 'lists',
    rowId: id,
    operation: 'update',
    payload: { deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  });
}
