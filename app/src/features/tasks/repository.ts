import { enqueueOutboxOp } from '../../lib/outbox';
import { getSupabaseClient } from '../../lib/supabase';
import { createUuid } from '../../lib/uuid';
import type { Database } from '../../types/database';

export type TaskRow = Database['public']['Tables']['tasks']['Row'];
export type TaskInsert = Database['public']['Tables']['tasks']['Insert'];

export async function fetchTasks(): Promise<TaskRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export function createTaskOffline(input: {
  title: string;
  notes?: string;
  priority?: 'low' | 'normal' | 'high';
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  reminder_at?: string | null;
  duration_minutes?: number | null;
  list_id?: string | null;
  checklist?: Array<{ id: string; text: string; done: boolean }>;
}): TaskRow {
  const now = new Date().toISOString();
  const scheduledDate = input.scheduled_date || null;
  const scheduledTime = scheduledDate && input.scheduled_time ? input.scheduled_time : null;
  const row: TaskRow = {
    id: createUuid(),
    list_id: input.list_id || null,
    title: input.title.trim(),
    notes: input.notes?.trim() ? input.notes.trim() : null,
    status: 'open',
    priority: input.priority ?? 'normal',
    scheduled_date: scheduledDate,
    scheduled_time: scheduledTime,
    reminder_at: input.reminder_at ?? null,
    duration_minutes: input.duration_minutes ?? null,
    checklist: (input.checklist ?? []) as unknown as TaskRow['checklist'],
    completed_at: null,
    archived_at: null,
    deleted_at: null,
    parent_id: null,
    move_count: 0,
    created_at: now,
    updated_at: now,
  };

  enqueueOutboxOp({
    table: 'tasks',
    rowId: row.id,
    operation: 'upsert',
    payload: row as unknown as Record<string, unknown>,
  });

  return row;
}

export function updateTaskOffline(id: string, patch: Partial<TaskRow>): void {
  enqueueOutboxOp({
    table: 'tasks',
    rowId: id,
    operation: 'update',
    payload: { ...patch, updated_at: new Date().toISOString() },
  });
}

export function upsertTaskOffline(task: TaskRow): void {
  enqueueOutboxOp({
    table: 'tasks',
    rowId: task.id,
    operation: 'upsert',
    payload: task as unknown as Record<string, unknown>,
  });
}

export function hardDeleteTaskOffline(id: string): void {
  enqueueOutboxOp({
    table: 'tasks',
    rowId: id,
    operation: 'delete',
    payload: { id },
  });
}
