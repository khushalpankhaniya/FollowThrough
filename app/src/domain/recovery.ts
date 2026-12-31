import type { Database } from '../types/database';
import { addDays } from './plan';
import { getActiveSchedule, occursOn, type RoutineLogRow, type RoutineScheduleRow } from './routines';

type TaskRow = Database['public']['Tables']['tasks']['Row'];
type RoutineRow = Database['public']['Tables']['routines']['Row'];
type DailyPlanRow = Database['public']['Tables']['daily_plans']['Row'];

export type RecoveryItem =
  | {
      kind: 'task';
      id: string;
      dateStr: string;
      task: TaskRow;
    }
  | {
      kind: 'routine';
      id: string;
      dateStr: string;
      routine: RoutineRow;
    };

/**
 * Unfinished dated tasks and missed fixed-day routine occurrences from before today.
 * - Inbox tasks (scheduled_date === null) are never overdue.
 * - Weekly-target (times_per_week) and flexible routines are never overdue.
 * - Rest days create no missed routines.
 */
export function selectRecoveryItems(params: {
  todayStr: string;
  tasks: TaskRow[];
  routines: RoutineRow[];
  schedules: RoutineScheduleRow[];
  logs: RoutineLogRow[];
  dailyPlans?: DailyPlanRow[];
  lookbackDays?: number;
}): RecoveryItem[] {
  const {
    todayStr,
    tasks,
    routines,
    schedules,
    logs,
    dailyPlans = [],
    lookbackDays = 14,
  } = params;

  const restDates = new Set(
    dailyPlans.filter((p) => p.day_mode === 'rest').map((p) => p.plan_date),
  );

  const items: RecoveryItem[] = [];

  for (const task of tasks) {
    if (
      !task.deleted_at &&
      !task.archived_at &&
      task.status === 'open' &&
      task.scheduled_date !== null &&
      task.scheduled_date < todayStr
    ) {
      items.push({
        kind: 'task',
        id: `task:${task.id}`,
        dateStr: task.scheduled_date,
        task,
      });
    }
  }

  for (const routine of routines) {
    if (routine.deleted_at || routine.archived_at || routine.paused_at) continue;
    const routineSchedules = schedules.filter((s) => s.routine_id === routine.id);
    if (routineSchedules.length === 0) continue;

    for (let offset = 1; offset <= lookbackDays; offset += 1) {
      const dateStr = addDays(todayStr, -offset);
      if (restDates.has(dateStr)) continue;

      const activeSchedule = getActiveSchedule(routineSchedules, dateStr);
      if (
        !activeSchedule ||
        activeSchedule.kind === 'times_per_week' ||
        activeSchedule.kind === 'flexible'
      ) {
        continue;
      }
      if (!occursOn(activeSchedule, dateStr)) continue;

      const hasLog = logs.some(
        (l) => l.routine_id === routine.id && l.occurrence_date === dateStr,
      );
      if (!hasLog) {
        items.push({
          kind: 'routine',
          id: `routine:${routine.id}:${dateStr}`,
          dateStr,
          routine,
        });
      }
    }
  }

  return items.sort((a, b) => b.dateStr.localeCompare(a.dateStr));
}
