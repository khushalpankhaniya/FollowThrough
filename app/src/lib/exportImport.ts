import type { QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { listsQueryKey } from '../features/lists/queries';
import type { ListRow } from '../features/lists/repository';
import {
  dailyFocusQueryKey,
  dailyPlansQueryKey,
  profileQueryKey,
} from '../features/plan/queries';
import type { DailyFocusRow, DailyPlanRow, ProfileRow } from '../features/plan/repository';
import { weeklyReviewsQueryKey } from '../features/progress/queries';
import type { WeeklyReviewRow } from '../features/progress/repository';
import {
  routineLogsQueryKey,
  routineSchedulesQueryKey,
  routinesQueryKey,
} from '../features/routines/queries';
import type { RoutineLogRow, RoutineRow } from '../features/routines/repository';
import type { RoutineScheduleRow } from '../domain/routines';
import { tasksQueryKey } from '../features/tasks/queries';
import type { TaskRow } from '../features/tasks/repository';
import { enqueueOutboxOp } from './outbox';

const backupSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  profile: z.record(z.string(), z.unknown()).nullable().optional(),
  lists: z.array(z.record(z.string(), z.unknown())).default([]),
  tasks: z.array(z.record(z.string(), z.unknown())).default([]),
  routines: z.array(z.record(z.string(), z.unknown())).default([]),
  routine_schedules: z.array(z.record(z.string(), z.unknown())).default([]),
  routine_logs: z.array(z.record(z.string(), z.unknown())).default([]),
  daily_plans: z.array(z.record(z.string(), z.unknown())).default([]),
  daily_focus: z.array(z.record(z.string(), z.unknown())).default([]),
  weekly_reviews: z.array(z.record(z.string(), z.unknown())).optional().default([]),
});

export type ExportBundle = z.infer<typeof backupSchema>;

export function buildExportBundle(queryClient: QueryClient): ExportBundle {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    profile: (queryClient.getQueryData<ProfileRow | null>(profileQueryKey) ?? null) as unknown as Record<string, unknown> | null,
    lists: (queryClient.getQueryData<ListRow[]>(listsQueryKey) ?? []) as unknown as Record<string, unknown>[],
    tasks: (queryClient.getQueryData<TaskRow[]>(tasksQueryKey) ?? []) as unknown as Record<string, unknown>[],
    routines: (queryClient.getQueryData<RoutineRow[]>(routinesQueryKey) ?? []) as unknown as Record<string, unknown>[],
    routine_schedules: (queryClient.getQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey) ?? []) as unknown as Record<string, unknown>[],
    routine_logs: (queryClient.getQueryData<RoutineLogRow[]>(routineLogsQueryKey) ?? []) as unknown as Record<string, unknown>[],
    daily_plans: (queryClient.getQueryData<DailyPlanRow[]>(dailyPlansQueryKey) ?? []) as unknown as Record<string, unknown>[],
    daily_focus: (queryClient.getQueryData<DailyFocusRow[]>(dailyFocusQueryKey) ?? []) as unknown as Record<string, unknown>[],
    weekly_reviews: (queryClient.getQueryData<WeeklyReviewRow[]>(weeklyReviewsQueryKey) ?? []) as unknown as Record<string, unknown>[],
  };
}

export function parseAndValidateBackup(raw: string): ExportBundle {
  const parsed: unknown = JSON.parse(raw);
  return backupSchema.parse(parsed);
}

export function applyImportedBundle(queryClient: QueryClient, bundle: ExportBundle): void {
  if (bundle.profile) {
    queryClient.setQueryData(profileQueryKey, bundle.profile);
    enqueueOutboxOp({
      table: 'profiles',
      rowId: String(bundle.profile.id ?? '00000000-0000-0000-0000-000000000001'),
      operation: 'upsert',
      payload: bundle.profile,
    });
  }

  const mergeById = <T extends Record<string, unknown>>(
    key: readonly unknown[],
    table: 'lists' | 'tasks' | 'routines' | 'routine_schedules' | 'routine_logs',
    incoming: T[],
  ) => {
    const existing = queryClient.getQueryData<T[]>(key) ?? [];
    const map = new Map<string, T>();
    for (const item of existing) map.set(String(item.id), item);
    for (const item of incoming) {
      map.set(String(item.id), item);
      enqueueOutboxOp({
        table,
        rowId: String(item.id),
        operation: 'upsert',
        payload: item,
      });
    }
    queryClient.setQueryData(key, Array.from(map.values()));
  };

  mergeById(listsQueryKey, 'lists', bundle.lists);
  mergeById(tasksQueryKey, 'tasks', bundle.tasks);
  mergeById(routinesQueryKey, 'routines', bundle.routines);
  mergeById(routineSchedulesQueryKey, 'routine_schedules', bundle.routine_schedules);
  mergeById(routineLogsQueryKey, 'routine_logs', bundle.routine_logs);

  for (const plan of bundle.daily_plans) {
    enqueueOutboxOp({
      table: 'daily_plans',
      rowId: String(plan.plan_date),
      operation: 'upsert',
      payload: plan,
    });
  }
  if (bundle.daily_plans.length > 0) {
    queryClient.setQueryData(dailyPlansQueryKey, bundle.daily_plans);
  }

  for (const focus of bundle.daily_focus) {
    enqueueOutboxOp({
      table: 'daily_focus',
      rowId: `${String(focus.plan_date)}:${String(focus.position)}`,
      operation: 'upsert',
      payload: focus,
    });
  }
  if (bundle.daily_focus.length > 0) {
    queryClient.setQueryData(dailyFocusQueryKey, bundle.daily_focus);
  }

  for (const review of bundle.weekly_reviews) {
    enqueueOutboxOp({
      table: 'weekly_reviews',
      rowId: String(review.week_start),
      operation: 'upsert',
      payload: review,
    });
  }
  if (bundle.weekly_reviews.length > 0) {
    queryClient.setQueryData(weeklyReviewsQueryKey, bundle.weekly_reviews);
  }
}
