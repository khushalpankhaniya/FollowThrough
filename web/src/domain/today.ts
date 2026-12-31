import type { Database } from '../types/database';
import {
  getActiveSchedule,
  getWeeklyTargetProgress,
  occursOn,
  type RoutineLogRow,
  type RoutineScheduleRow,
  type WeeklyTargetProgressResult,
} from './routines';

type TaskRow = Database['public']['Tables']['tasks']['Row'];
type RoutineRow = Database['public']['Tables']['routines']['Row'];
type DailyFocusRow = Database['public']['Tables']['daily_focus']['Row'];

export interface TodayRoutineItem {
  routine: RoutineRow;
  schedule: RoutineScheduleRow;
  completedLog: RoutineLogRow | null;
}

export interface TodayWeeklyTargetItem {
  routine: RoutineRow;
  schedule: RoutineScheduleRow;
  progress: WeeklyTargetProgressResult;
}

export type TodayFocusEntry =
  | { kind: 'task'; position: number; task: TaskRow }
  | { kind: 'routine'; position: number; item: TodayRoutineItem };

export interface TodaySelection {
  focus: TodayFocusEntry[];
  timedTasks: TaskRow[];
  timedRoutines: TodayRoutineItem[];
  anytimeTasks: TaskRow[];
  anytimeRoutines: TodayRoutineItem[];
  weeklyTargets: TodayWeeklyTargetItem[];
  flexibleRoutines: RoutineRow[];
  completedTasks: TaskRow[];
  completedRoutines: TodayRoutineItem[];
  doneCount: number;
  totalCount: number;
  workloadItems: { duration_minutes: number | null }[];
}

export function selectTodayItems(params: {
  todayStr: string;
  weekStartsOn?: number;
  tasks: TaskRow[];
  routines: RoutineRow[];
  schedules: RoutineScheduleRow[];
  logs: RoutineLogRow[];
  focusRows: DailyFocusRow[];
}): TodaySelection {
  const { todayStr, weekStartsOn = 1, tasks, routines, schedules, logs, focusRows } = params;

  const todayTasks = tasks.filter(
    (t) =>
      !t.deleted_at &&
      !t.archived_at &&
      t.status !== 'skipped' &&
      t.scheduled_date === todayStr,
  );

  const dueRoutines: TodayRoutineItem[] = [];
  const weeklyTargets: TodayWeeklyTargetItem[] = [];
  const flexibleRoutines: RoutineRow[] = [];

  for (const routine of routines) {
    if (routine.deleted_at || routine.archived_at || routine.paused_at) continue;

    const routineSchedules = schedules.filter((s) => s.routine_id === routine.id);
    const activeSchedule = getActiveSchedule(routineSchedules, todayStr);
    if (!activeSchedule) continue;

    if (activeSchedule.kind === 'flexible') {
      flexibleRoutines.push(routine);
      continue;
    }

    if (activeSchedule.kind === 'times_per_week') {
      weeklyTargets.push({
        routine,
        schedule: activeSchedule,
        progress: getWeeklyTargetProgress(activeSchedule, logs, todayStr, weekStartsOn),
      });
      continue;
    }

    if (!occursOn(activeSchedule, todayStr)) continue;

    const todayLogs = logs.filter(
      (l) => l.routine_id === routine.id && l.occurrence_date === todayStr,
    );
    const isSkippedToday = todayLogs.some((l) => l.status === 'skipped');
    if (isSkippedToday) continue;

    const completedLog =
      todayLogs.find((l) => l.status === 'completed' || l.status === 'partial') ?? null;
    dueRoutines.push({ routine, schedule: activeSchedule, completedLog });
  }

  // Focus items (max 3)
  const todayFocusRows = focusRows
    .filter((f) => f.plan_date === todayStr)
    .sort((a, b) => a.position - b.position)
    .slice(0, 3);

  const focusTaskIds = new Set<string>();
  const focusRoutineIds = new Set<string>();
  const focus: TodayFocusEntry[] = [];

  for (const row of todayFocusRows) {
    if (row.task_id) {
      const task = todayTasks.find((t) => t.id === row.task_id && t.status === 'open');
      if (task) {
        focusTaskIds.add(task.id);
        focus.push({ kind: 'task', position: row.position, task });
      }
    } else if (row.routine_id) {
      const item = dueRoutines.find(
        (r) => r.routine.id === row.routine_id && r.completedLog === null,
      );
      if (item) {
        focusRoutineIds.add(item.routine.id);
        focus.push({ kind: 'routine', position: row.position, item });
      }
    }
  }

  const openTasks = todayTasks.filter((t) => t.status === 'open' && !focusTaskIds.has(t.id));
  const completedTasks = todayTasks.filter((t) => t.status === 'completed');

  const timedTasks = openTasks
    .filter((t) => t.scheduled_time !== null)
    .sort((a, b) => (a.scheduled_time ?? '').localeCompare(b.scheduled_time ?? ''));
  const anytimeTasks = openTasks.filter((t) => t.scheduled_time === null);

  const openRoutines = dueRoutines.filter(
    (r) => r.completedLog === null && !focusRoutineIds.has(r.routine.id),
  );
  const completedRoutines = dueRoutines.filter((r) => r.completedLog !== null);

  const timedRoutines = openRoutines
    .filter((r) => r.routine.scheduled_time !== null)
    .sort((a, b) =>
      (a.routine.scheduled_time ?? '').localeCompare(b.routine.scheduled_time ?? ''),
    );
  const anytimeRoutines = openRoutines.filter((r) => r.routine.scheduled_time === null);

  const doneCount = completedTasks.length + completedRoutines.length;
  const totalCount = todayTasks.length + dueRoutines.length;

  const workloadItems = [
    ...todayTasks.map((t) => ({ duration_minutes: t.duration_minutes })),
    ...dueRoutines.map((r) => ({ duration_minutes: r.routine.duration_minutes })),
  ];

  return {
    focus,
    timedTasks,
    timedRoutines,
    anytimeTasks,
    anytimeRoutines,
    weeklyTargets,
    flexibleRoutines,
    completedTasks,
    completedRoutines,
    doneCount,
    totalCount,
    workloadItems,
  };
}
