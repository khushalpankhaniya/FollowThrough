import { formatLocalDate } from '../../domain/dates';
import type { RoutineScheduleRow } from '../../domain/routines';
import { enqueueOutboxOp } from '../../lib/outbox';
import { getSupabaseClient } from '../../lib/supabase';
import { createUuid } from '../../lib/uuid';
import type { Database } from '../../types/database';

export type RoutineRow = Database['public']['Tables']['routines']['Row'];
export type RoutineLogRow = Database['public']['Tables']['routine_logs']['Row'];

export interface RoutineFormInput {
  title: string;
  notes?: string;
  priority: 'low' | 'normal' | 'high';
  scheduled_time?: string;
  reminder_time?: string;
  effective_from?: string;
  duration_minutes?: number | null;
  list_id?: string | null;
  kind: RoutineScheduleRow['kind'];
  weekdays: number[];
  interval_days?: number | null;
  times_per_week?: number | null;
  month_day?: number | null;
}

export async function fetchRoutines(): Promise<RoutineRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('routines')
    .select('*')
    .is('deleted_at', null)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchRoutineSchedules(): Promise<RoutineScheduleRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('routine_schedules')
    .select('*')
    .order('effective_from', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchRoutineLogs(): Promise<RoutineLogRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('routine_logs')
    .select('*')
    .order('occurrence_date', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export function createRoutineOffline(input: RoutineFormInput): {
  routine: RoutineRow;
  schedule: RoutineScheduleRow;
} {
  const now = new Date().toISOString();
  const effectiveFrom = input.effective_from || formatLocalDate(new Date());
  const routineId = createUuid();

  const routine: RoutineRow = {
    id: routineId,
    list_id: input.list_id || null,
    title: input.title.trim(),
    notes: input.notes?.trim() ? input.notes.trim() : null,
    priority: input.priority,
    scheduled_time: input.scheduled_time || null,
    reminder_time: input.reminder_time || null,
    duration_minutes: input.duration_minutes ?? null,
    paused_at: null,
    archived_at: null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  };

  const schedule: RoutineScheduleRow = {
    id: createUuid(),
    routine_id: routineId,
    effective_from: effectiveFrom,
    kind: input.kind,
    weekdays: input.kind === 'weekdays' || input.kind === 'weekly' ? input.weekdays : null,
    interval_days: input.kind === 'every_n_days' ? (input.interval_days ?? 2) : null,
    times_per_week: input.kind === 'times_per_week' ? (input.times_per_week ?? 3) : null,
    month_day: input.kind === 'monthly' ? (input.month_day ?? 1) : null,
  };

  enqueueOutboxOp({
    table: 'routines',
    rowId: routine.id,
    operation: 'upsert',
    payload: routine as unknown as Record<string, unknown>,
  });
  enqueueOutboxOp({
    table: 'routine_schedules',
    rowId: schedule.id,
    operation: 'upsert',
    payload: schedule as unknown as Record<string, unknown>,
  });

  return { routine, schedule };
}

export function updateRoutineOffline(id: string, patch: Partial<RoutineRow>): void {
  enqueueOutboxOp({
    table: 'routines',
    rowId: id,
    operation: 'update',
    payload: { ...patch, updated_at: new Date().toISOString() },
  });
}

export function upsertRoutineScheduleOffline(schedule: RoutineScheduleRow): void {
  enqueueOutboxOp({
    table: 'routine_schedules',
    rowId: schedule.id,
    operation: 'upsert',
    payload: schedule as unknown as Record<string, unknown>,
  });
}

export function createRoutineLogOffline(params: {
  routineId: string;
  occurrenceDate: string;
  seq: number;
  status: RoutineLogRow['status'];
}): RoutineLogRow {
  const now = new Date().toISOString();
  const row: RoutineLogRow = {
    id: createUuid(),
    routine_id: params.routineId,
    occurrence_date: params.occurrenceDate,
    seq: params.seq,
    status: params.status,
    moved_to: null,
    completed_at: params.status === 'completed' || params.status === 'partial' ? now : null,
    created_at: now,
  };
  enqueueOutboxOp({
    table: 'routine_logs',
    rowId: row.id,
    operation: 'upsert',
    payload: row as unknown as Record<string, unknown>,
  });
  return row;
}

export function deleteRoutineLogOffline(logId: string): void {
  enqueueOutboxOp({
    table: 'routine_logs',
    rowId: logId,
    operation: 'delete',
    payload: { id: logId },
  });
}
