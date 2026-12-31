import { enqueueOutboxOp } from '../../lib/outbox';
import { getSupabaseClient } from '../../lib/supabase';
import { createUuid } from '../../lib/uuid';
import type { Database, Json } from '../../types/database';
import type { TaskFormValues } from './schema';

export type TaskRow = Database['public']['Tables']['tasks']['Row'];

export async function fetchTasks(): Promise<TaskRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }
  return data ?? [];
}

function normalizeDuration(val: TaskFormValues['duration_minutes']): number | null {
  if (!val || val.trim() === '') return null;
  const num = Number(val);
  return Number.isInteger(num) && num >= 1 && num <= 1440 ? num : null;
}

export function createTaskOffline(
  values: TaskFormValues & { parent_id?: string | null },
): TaskRow {
  const now = new Date().toISOString();
  const scheduledDate = values.scheduled_date ? values.scheduled_date : null;
  const scheduledTime = scheduledDate && values.scheduled_time ? values.scheduled_time : null;

  const row: TaskRow = {
    id: createUuid(),
    list_id: values.list_id ? values.list_id : null,
    title: values.title.trim(),
    notes: values.notes?.trim() ? values.notes.trim() : null,
    status: 'open',
    priority: values.priority ?? 'normal',
    scheduled_date: scheduledDate,
    scheduled_time: scheduledTime,
    reminder_at: null,
    duration_minutes: normalizeDuration(values.duration_minutes),
    checklist: (values.checklist ?? []) as unknown as Json,
    parent_id: values.parent_id ?? null,
    move_count: 0,
    completed_at: null,
    archived_at: null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  };

  enqueueOutboxOp({
    table: 'tasks',
    rowId: row.id,
    operation: 'upsert',
    payload: row,
  });

  return row;
}

export function updateTaskOffline(id: string, patch: Partial<TaskRow>): Partial<TaskRow> {
  const fullPatch: Partial<TaskRow> = {
    ...patch,
    updated_at: new Date().toISOString(),
  };

  enqueueOutboxOp({
    table: 'tasks',
    rowId: id,
    operation: 'update',
    payload: fullPatch,
  });

  return fullPatch;
}
