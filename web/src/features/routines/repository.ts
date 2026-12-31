import { formatLocalDate } from '../../domain/dates';
import type { RoutineLogRow, RoutineScheduleRow } from '../../domain/routines';
import { enqueueOutboxOp } from '../../lib/outbox';
import { getSupabaseClient } from '../../lib/supabase';
import { createUuid } from '../../lib/uuid';
import type { Database } from '../../types/database';
import type { RoutineFormValues } from './schema';

export type RoutineRow = Database['public']['Tables']['routines']['Row'];

export async function fetchRoutines(): Promise<RoutineRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('routines')
    .select('*')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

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

function normalizeDuration(val: RoutineFormValues['duration_minutes']): number | null {
  if (!val || val.trim() === '') return null;
  const num = Number(val);
  return Number.isInteger(num) && num >= 1 && num <= 1440 ? num : null;
}

export function buildScheduleRow(
  routineId: string,
  values: RoutineFormValues,
  effectiveFrom: string,
  existingId?: string,
): RoutineScheduleRow {
  return {
    id: existingId ?? createUuid(),
    routine_id: routineId,
    effective_from: effectiveFrom,
    kind: values.kind,
    weekdays:
      values.kind === 'weekdays'
        ? values.weekdays
        : values.kind === 'weekly'
          ? [values.weekdays[0]]
          : null,
    interval_days: values.kind === 'every_n_days' ? Number(values.interval_days) : null,
    times_per_week: values.kind === 'times_per_week' ? Number(values.times_per_week) : null,
    month_day: values.kind === 'monthly' ? Number(values.month_day) : null,
  };
}

export function createRoutineOffline(values: RoutineFormValues): {
  routine: RoutineRow;
  schedule: RoutineScheduleRow;
} {
  const now = new Date().toISOString();
  const today = formatLocalDate(new Date());

  const routine: RoutineRow = {
    id: createUuid(),
    list_id: values.list_id ? values.list_id : null,
    title: values.title.trim(),
    notes: values.notes?.trim() ? values.notes.trim() : null,
    priority: values.priority,
    scheduled_time: values.scheduled_time ? values.scheduled_time : null,
    reminder_time: null,
    duration_minutes: normalizeDuration(values.duration_minutes),
    paused_at: null,
    archived_at: null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  };

  const schedule = buildScheduleRow(routine.id, values, today);

  enqueueOutboxOp({
    table: 'routines',
    rowId: routine.id,
    operation: 'upsert',
    payload: routine,
  });

  enqueueOutboxOp({
    table: 'routine_schedules',
    rowId: schedule.id,
    operation: 'upsert',
    payload: schedule,
  });

  return { routine, schedule };
}

export function updateRoutineOffline(
  id: string,
  patch: Partial<RoutineRow>,
): Partial<RoutineRow> {
  const fullPatch: Partial<RoutineRow> = {
    ...patch,
    updated_at: new Date().toISOString(),
  };

  enqueueOutboxOp({
    table: 'routines',
    rowId: id,
    operation: 'update',
    payload: fullPatch,
  });

  return fullPatch;
}

export function upsertScheduleVersionOffline(schedule: RoutineScheduleRow): void {
  enqueueOutboxOp({
    table: 'routine_schedules',
    rowId: schedule.id,
    operation: 'upsert',
    payload: schedule,
  });
}

export function logRoutineOccurrenceOffline(params: {
  routineId: string;
  occurrenceDate: string;
  seq: number;
  status: 'completed' | 'partial' | 'skipped';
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
    payload: row,
  });

  return row;
}

export function deleteRoutineLogOffline(logId: string): void {
  enqueueOutboxOp({
    table: 'routine_logs',
    rowId: logId,
    operation: 'delete',
    payload: {},
  });
}
