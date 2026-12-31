import type { QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { listsQueryKey } from '../features/lists/queries';
import type { ListRow } from '../features/lists/repository';
import {
  dailyFocusQueryKey,
  dailyPlansQueryKey,
} from '../features/plan/queries';
import type { DailyFocusRow, DailyPlanRow } from '../features/plan/repository';
import {
  routineLogsQueryKey,
  routineSchedulesQueryKey,
  routinesQueryKey,
} from '../features/routines/queries';
import { weeklyReviewsQueryKey } from '../features/progress/queries';
import type { WeeklyReviewRow } from '../features/progress/repository';
import type { RoutineRow } from '../features/routines/repository';
import { tasksQueryKey } from '../features/tasks/queries';
import type { TaskRow } from '../features/tasks/repository';
import type { RoutineLogRow, RoutineScheduleRow } from '../domain/routines';
import { enqueueOutboxOp } from './outbox';

export const CURRENT_SCHEMA_VERSION = 1;

export const backupSchema = z.object({
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  exportedAt: z.string(),
  lists: z.array(z.record(z.string(), z.unknown())),
  tasks: z.array(z.record(z.string(), z.unknown())),
  routines: z.array(z.record(z.string(), z.unknown())),
  routine_schedules: z.array(z.record(z.string(), z.unknown())),
  routine_logs: z.array(z.record(z.string(), z.unknown())),
  daily_plans: z.array(z.record(z.string(), z.unknown())),
  daily_focus: z.array(z.record(z.string(), z.unknown())),
  weekly_reviews: z.array(z.record(z.string(), z.unknown())).optional(),
});

export interface ExportBundle {
  schemaVersion: number;
  exportedAt: string;
  lists: ListRow[];
  tasks: TaskRow[];
  routines: RoutineRow[];
  routine_schedules: RoutineScheduleRow[];
  routine_logs: RoutineLogRow[];
  daily_plans: DailyPlanRow[];
  daily_focus: DailyFocusRow[];
  weekly_reviews?: WeeklyReviewRow[];
}

export function buildExportBundle(queryClient: QueryClient): ExportBundle {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    lists: queryClient.getQueryData<ListRow[]>(listsQueryKey) ?? [],
    tasks: queryClient.getQueryData<TaskRow[]>(tasksQueryKey) ?? [],
    routines: queryClient.getQueryData<RoutineRow[]>(routinesQueryKey) ?? [],
    routine_schedules:
      queryClient.getQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey) ?? [],
    routine_logs: queryClient.getQueryData<RoutineLogRow[]>(routineLogsQueryKey) ?? [],
    daily_plans: queryClient.getQueryData<DailyPlanRow[]>(dailyPlansQueryKey) ?? [],
    daily_focus: queryClient.getQueryData<DailyFocusRow[]>(dailyFocusQueryKey) ?? [],
    weekly_reviews: queryClient.getQueryData<WeeklyReviewRow[]>(weeklyReviewsQueryKey) ?? [],
  };
}

export function parseAndValidateBackup(rawText: string): ExportBundle {
  const parsedJson: unknown = JSON.parse(rawText);
  const result = backupSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new Error('Invalid backup file format or unsupported schemaVersion.');
  }
  return result.data as unknown as ExportBundle;
}

export function applyImportedBundle(queryClient: QueryClient, bundle: ExportBundle): void {
  queryClient.setQueryData(listsQueryKey, bundle.lists);
  queryClient.setQueryData(tasksQueryKey, bundle.tasks);
  queryClient.setQueryData(routinesQueryKey, bundle.routines);
  queryClient.setQueryData(routineSchedulesQueryKey, bundle.routine_schedules);
  queryClient.setQueryData(routineLogsQueryKey, bundle.routine_logs);
  queryClient.setQueryData(dailyPlansQueryKey, bundle.daily_plans);
  queryClient.setQueryData(dailyFocusQueryKey, bundle.daily_focus);
  if (bundle.weekly_reviews) {
    queryClient.setQueryData(weeklyReviewsQueryKey, bundle.weekly_reviews);
  }

  for (const row of bundle.lists) {
    enqueueOutboxOp({ table: 'lists', rowId: row.id, operation: 'upsert', payload: row });
  }
  for (const row of bundle.tasks) {
    enqueueOutboxOp({ table: 'tasks', rowId: row.id, operation: 'upsert', payload: row });
  }
  for (const row of bundle.routines) {
    enqueueOutboxOp({ table: 'routines', rowId: row.id, operation: 'upsert', payload: row });
  }
  for (const row of bundle.routine_schedules) {
    enqueueOutboxOp({
      table: 'routine_schedules',
      rowId: row.id,
      operation: 'upsert',
      payload: row,
    });
  }
  for (const row of bundle.routine_logs) {
    enqueueOutboxOp({
      table: 'routine_logs',
      rowId: row.id,
      operation: 'upsert',
      payload: row,
    });
  }
  for (const row of bundle.daily_plans) {
    enqueueOutboxOp({
      table: 'daily_plans',
      rowId: row.plan_date,
      operation: 'upsert',
      payload: row,
    });
  }
  for (const row of bundle.daily_focus) {
    enqueueOutboxOp({
      table: 'daily_focus',
      rowId: `${row.plan_date}:${row.position}`,
      operation: 'upsert',
      payload: row,
    });
  }
  for (const row of bundle.weekly_reviews ?? []) {
    enqueueOutboxOp({
      table: 'weekly_reviews',
      rowId: row.week_start,
      operation: 'upsert',
      payload: row,
    });
  }
}
