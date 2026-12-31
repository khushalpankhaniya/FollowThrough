import type { Database } from '../types/database';
import { getActiveSchedule, getWeekRange, occursOn, type RoutineLogRow, type RoutineScheduleRow } from './routines';

type TaskRow = Database['public']['Tables']['tasks']['Row'];
type RoutineRow = Database['public']['Tables']['routines']['Row'];

function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, deltaDays: number): string {
  const base = parseUtcDate(dateStr);
  return formatUtcDate(new Date(base.getTime() + deltaDays * 86_400_000));
}

export function getWeekDays(anchorDateStr: string, weekStartsOn = 1): string[] {
  const { weekStart } = getWeekRange(anchorDateStr, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export interface MonthCell {
  dateStr: string;
  dayNumber: number;
  inMonth: boolean;
}

export function getMonthGrid(
  year: number,
  monthZeroBased: number,
  weekStartsOn = 1,
): MonthCell[] {
  const firstOfMonth = new Date(Date.UTC(year, monthZeroBased, 1));
  const startWeekday = firstOfMonth.getUTCDay();
  const leadingDays = (startWeekday - weekStartsOn + 7) % 7;

  const daysInMonth = new Date(Date.UTC(year, monthZeroBased + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;

  const gridStart = new Date(firstOfMonth.getTime() - leadingDays * 86_400_000);
  const cells: MonthCell[] = [];

  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(gridStart.getTime() + i * 86_400_000);
    cells.push({
      dateStr: formatUtcDate(cellDate),
      dayNumber: cellDate.getUTCDate(),
      inMonth: cellDate.getUTCMonth() === monthZeroBased,
    });
  }

  return cells;
}

export function shiftMonth(
  year: number,
  monthZeroBased: number,
  deltaMonths: number,
): { year: number; month: number } {
  const d = new Date(Date.UTC(year, monthZeroBased + deltaMonths, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

export interface PlanDaySelection {
  tasks: TaskRow[];
  routines: { routine: RoutineRow; completed: boolean }[];
  workloadItems: { duration_minutes: number | null }[];
}

export function selectDayItems(params: {
  dateStr: string;
  tasks: TaskRow[];
  routines: RoutineRow[];
  schedules: RoutineScheduleRow[];
  logs: RoutineLogRow[];
}): PlanDaySelection {
  const { dateStr, tasks, routines, schedules, logs } = params;

  const dayTasks = tasks
    .filter(
      (t) =>
        !t.deleted_at &&
        !t.archived_at &&
        t.status !== 'skipped' &&
        t.scheduled_date === dateStr,
    )
    .sort((a, b) => {
      if (a.scheduled_time && b.scheduled_time) {
        return a.scheduled_time.localeCompare(b.scheduled_time);
      }
      if (a.scheduled_time) return -1;
      if (b.scheduled_time) return 1;
      return 0;
    });

  const dayRoutines: { routine: RoutineRow; completed: boolean }[] = [];

  for (const routine of routines) {
    if (routine.deleted_at || routine.archived_at || routine.paused_at) continue;
    const routineSchedules = schedules.filter((s) => s.routine_id === routine.id);
    const activeSchedule = getActiveSchedule(routineSchedules, dateStr);
    if (
      !activeSchedule ||
      activeSchedule.kind === 'times_per_week' ||
      activeSchedule.kind === 'flexible'
    ) {
      continue;
    }
    if (!occursOn(activeSchedule, dateStr)) continue;

    const dayLogs = logs.filter(
      (l) => l.routine_id === routine.id && l.occurrence_date === dateStr,
    );
    if (dayLogs.some((l) => l.status === 'skipped')) continue;

    dayRoutines.push({
      routine,
      completed: dayLogs.some((l) => l.status === 'completed'),
    });
  }

  const workloadItems = [
    ...dayTasks.map((t) => ({ duration_minutes: t.duration_minutes })),
    ...dayRoutines.map((r) => ({ duration_minutes: r.routine.duration_minutes })),
  ];

  return {
    tasks: dayTasks,
    routines: dayRoutines,
    workloadItems,
  };
}
