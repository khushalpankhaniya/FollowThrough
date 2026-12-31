import type { Database } from '../types/database';
import { formatLocalDate } from './dates';
import { addDays } from './plan';
import {
  getActiveSchedule,
  getWeekRange,
  getWeeklyTargetProgress,
  type RoutineLogRow,
  type RoutineScheduleRow,
} from './routines';

type TaskRow = Database['public']['Tables']['tasks']['Row'];
type RoutineRow = Database['public']['Tables']['routines']['Row'];
type DailyPlanRow = Database['public']['Tables']['daily_plans']['Row'];

function getTaskCompletedDate(task: TaskRow): string | null {
  if (task.completed_at) {
    return formatLocalDate(new Date(task.completed_at));
  }
  return task.scheduled_date;
}

export interface RoutineConsistencyItem {
  routine: RoutineRow;
  completedThisWeek: number;
  partialThisWeek: number;
  totalSessions: number;
}

export interface WeeklyTargetSummaryItem {
  routine: RoutineRow;
  completed: number;
  target: number;
  displayCompleted: number;
  extra: number;
}

export interface ProgressSummary {
  weekStart: string;
  weekEnd: string;
  activeDaysThisWeek: number;
  tasksCompletedThisWeek: number;
  tasksCompletedTotal: number;
  routineSessionsThisWeek: number;
  weeklyTargets: WeeklyTargetSummaryItem[];
  routineConsistency: RoutineConsistencyItem[];
}

export function computeProgressSummary(params: {
  todayStr: string;
  weekStartsOn?: number;
  tasks: TaskRow[];
  routines: RoutineRow[];
  schedules: RoutineScheduleRow[];
  logs: RoutineLogRow[];
}): ProgressSummary {
  const { todayStr, weekStartsOn = 1, tasks, routines, schedules, logs } = params;
  const { weekStart, weekEnd } = getWeekRange(todayStr, weekStartsOn);

  const completedTasks = tasks.filter((t) => !t.deleted_at && t.status === 'completed');
  const tasksCompletedTotal = completedTasks.length;

  let tasksCompletedThisWeek = 0;
  const activeDaysSet = new Set<string>();
  for (const t of completedTasks) {
    const d = getTaskCompletedDate(t);
    if (d && d >= weekStart && d <= weekEnd) {
      tasksCompletedThisWeek += 1;
      activeDaysSet.add(d);
    }
  }

  const activeRoutineIds = new Set(
    routines.filter((r) => !r.deleted_at && !r.archived_at).map((r) => r.id),
  );

  const weekRoutineLogs = logs.filter(
    (l) =>
      activeRoutineIds.has(l.routine_id) &&
      (l.status === 'completed' || l.status === 'partial') &&
      l.occurrence_date >= weekStart &&
      l.occurrence_date <= weekEnd,
  );
  for (const l of weekRoutineLogs) {
    activeDaysSet.add(l.occurrence_date);
  }
  const routineSessionsThisWeek = weekRoutineLogs.length;

  const weeklyTargets: WeeklyTargetSummaryItem[] = [];
  const routineConsistency: RoutineConsistencyItem[] = [];

  for (const routine of routines) {
    if (routine.deleted_at || routine.archived_at) continue;

    const routineSchedules = schedules.filter((s) => s.routine_id === routine.id);
    const activeSchedule = getActiveSchedule(routineSchedules, todayStr);

    if (activeSchedule?.kind === 'times_per_week') {
      const targetProgress = getWeeklyTargetProgress(activeSchedule, logs, todayStr, weekStartsOn);
      weeklyTargets.push({
        routine,
        completed: targetProgress.completed,
        target: targetProgress.target,
        displayCompleted: targetProgress.displayCompleted,
        extra: targetProgress.extra,
      });
    }

    const rLogs = logs.filter((l) => l.routine_id === routine.id);
    const completedThisWeek = rLogs.filter(
      (l) =>
        l.status === 'completed' &&
        l.occurrence_date >= weekStart &&
        l.occurrence_date <= weekEnd,
    ).length;
    const partialThisWeek = rLogs.filter(
      (l) =>
        l.status === 'partial' &&
        l.occurrence_date >= weekStart &&
        l.occurrence_date <= weekEnd,
    ).length;
    const totalSessions = rLogs.filter(
      (l) => l.status === 'completed' || l.status === 'partial',
    ).length;

    routineConsistency.push({
      routine,
      completedThisWeek,
      partialThisWeek,
      totalSessions,
    });
  }

  return {
    weekStart,
    weekEnd,
    activeDaysThisWeek: activeDaysSet.size,
    tasksCompletedThisWeek,
    tasksCompletedTotal,
    routineSessionsThisWeek,
    weeklyTargets,
    routineConsistency,
  };
}

export interface ActivityCell {
  dateStr: string;
  count: number;
  level: 0 | 1 | 2 | 3;
}

export function buildActivityCalendar(params: {
  todayStr: string;
  daysCount?: number;
  tasks: TaskRow[];
  logs: RoutineLogRow[];
}): ActivityCell[] {
  const { todayStr, daysCount = 35, tasks, logs } = params;
  const counts = new Map<string, number>();

  for (const t of tasks) {
    if (t.deleted_at || t.status !== 'completed') continue;
    const d = getTaskCompletedDate(t);
    if (d) {
      counts.set(d, (counts.get(d) ?? 0) + 1);
    }
  }

  for (const l of logs) {
    if (l.status === 'completed' || l.status === 'partial') {
      counts.set(l.occurrence_date, (counts.get(l.occurrence_date) ?? 0) + 1);
    }
  }

  const cells: ActivityCell[] = [];
  for (let i = daysCount - 1; i >= 0; i -= 1) {
    const dateStr = addDays(todayStr, -i);
    const count = counts.get(dateStr) ?? 0;
    const level: 0 | 1 | 2 | 3 = count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : 3;
    cells.push({ dateStr, count, level });
  }

  return cells;
}

export interface HistoryEntry {
  id: string;
  dateStr: string;
  kind: 'task' | 'routine' | 'checkin';
  title: string;
  detail: string;
}

export function buildHistoryFeed(params: {
  tasks: TaskRow[];
  routines: RoutineRow[];
  logs: RoutineLogRow[];
  dailyPlans: DailyPlanRow[];
  searchQuery?: string;
}): HistoryEntry[] {
  const { tasks, routines, logs, dailyPlans, searchQuery = '' } = params;
  const routineMap = new Map(routines.map((r) => [r.id, r.title]));
  const entries: HistoryEntry[] = [];

  for (const t of tasks) {
    if (t.deleted_at || t.status !== 'completed') continue;
    const dateStr = getTaskCompletedDate(t) ?? formatLocalDate(new Date(t.updated_at));
    entries.push({
      id: `hist-task-${t.id}`,
      dateStr,
      kind: 'task',
      title: t.title,
      detail: 'Completed task',
    });
  }

  for (const l of logs) {
    const title = routineMap.get(l.routine_id) ?? 'Routine';
    const label =
      l.status === 'completed'
        ? 'Completed routine'
        : l.status === 'partial'
          ? 'Smaller routine session (partial)'
          : l.status === 'skipped'
            ? 'Skipped routine'
            : 'Moved routine';
    entries.push({
      id: `hist-log-${l.id}`,
      dateStr: l.occurrence_date,
      kind: 'routine',
      title,
      detail: label,
    });
  }

  for (const p of dailyPlans) {
    if (p.note && p.note.trim().length > 0) {
      entries.push({
        id: `hist-note-${p.plan_date}`,
        dateStr: p.plan_date,
        kind: 'checkin',
        title: p.note.trim(),
        detail: `Evening check-in (${p.day_mode})`,
      });
    }
  }

  const normalized = searchQuery.trim().toLowerCase();
  const filtered = normalized
    ? entries.filter(
        (e) =>
          e.title.toLowerCase().includes(normalized) ||
          e.detail.toLowerCase().includes(normalized),
      )
    : entries;

  return filtered.sort((a, b) => b.dateStr.localeCompare(a.dateStr));
}
