import type { Database } from '../types/database';

export type RoutineScheduleRow = Database['public']['Tables']['routine_schedules']['Row'];
export type RoutineLogRow = Database['public']['Tables']['routine_logs']['Row'];

/** Parse a local `yyyy-MM-dd` string into a UTC-midnight Date for pure calendar arithmetic. */
function toUtcCalendarDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtcCalendarDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysBetween(startDateStr: string, endDateStr: string): number {
  const start = toUtcCalendarDate(startDateStr).getTime();
  const end = toUtcCalendarDate(endDateStr).getTime();
  return Math.round((end - start) / 86_400_000);
}

export function getDaysInMonth(year: number, monthIndexZeroBased: number): number {
  return new Date(Date.UTC(year, monthIndexZeroBased + 1, 0)).getUTCDate();
}

/**
 * Pick the schedule row with the latest `effective_from <= dateStr`.
 */
export function getActiveSchedule(
  schedules: RoutineScheduleRow[],
  dateStr: string,
): RoutineScheduleRow | null {
  let best: RoutineScheduleRow | null = null;
  for (const s of schedules) {
    if (s.effective_from <= dateStr) {
      if (!best || s.effective_from > best.effective_from) {
        best = s;
      }
    }
  }
  return best;
}

/**
 * Compute whether a routine schedule occurs on a given `yyyy-MM-dd` date.
 * Note: `times_per_week` is flexible (no fixed daily occurrence), so it returns `false`.
 */
export function occursOn(schedule: RoutineScheduleRow, dateStr: string): boolean {
  if (dateStr < schedule.effective_from) {
    return false;
  }

  const cal = toUtcCalendarDate(dateStr);
  const weekday = cal.getUTCDay(); // 0 = Sunday .. 6 = Saturday

  switch (schedule.kind) {
    case 'daily':
      return true;

    case 'weekdays':
    case 'weekly':
      return Boolean(schedule.weekdays && schedule.weekdays.includes(weekday));

    case 'every_n_days': {
      const interval = schedule.interval_days ?? 0;
      if (interval < 2) return false;
      const diff = daysBetween(schedule.effective_from, dateStr);
      return diff >= 0 && diff % interval === 0;
    }

    case 'monthly': {
      const targetDay = schedule.month_day ?? 0;
      if (targetDay < 1 || targetDay > 31) return false;
      const lastDay = getDaysInMonth(cal.getUTCFullYear(), cal.getUTCMonth());
      const effectiveDay = Math.min(targetDay, lastDay);
      return cal.getUTCDate() === effectiveDay;
    }

    case 'times_per_week':
    case 'flexible':
      return false;
  }
}

/**
 * Compute `[weekStart, weekEnd]` (`yyyy-MM-dd` inclusive) containing `dateStr`,
 * given `weekStartsOn` (`0 = Sunday .. 6 = Saturday`, default `1 = Monday`).
 */
export function getWeekRange(
  dateStr: string,
  weekStartsOn = 1,
): { weekStart: string; weekEnd: string } {
  const cal = toUtcCalendarDate(dateStr);
  const day = cal.getUTCDay();
  const offset = (day - weekStartsOn + 7) % 7;
  const start = new Date(cal.getTime() - offset * 86_400_000);
  const end = new Date(start.getTime() + 6 * 86_400_000);
  return {
    weekStart: fromUtcCalendarDate(start),
    weekEnd: fromUtcCalendarDate(end),
  };
}

export interface WeeklyTargetProgressResult {
  completed: number;
  target: number;
  displayCompleted: number;
  extra: number;
}

/**
 * Count completed sessions in the week containing `dateStr`.
 * Multiple sessions on the same day (`seq = 1, 2, ...`) all count.
 */
export function getWeeklyTargetProgress(
  schedule: RoutineScheduleRow,
  logs: RoutineLogRow[],
  dateStr: string,
  weekStartsOn = 1,
): WeeklyTargetProgressResult {
  const target = schedule.times_per_week ?? 0;
  const { weekStart, weekEnd } = getWeekRange(dateStr, weekStartsOn);

  const completed = logs.filter(
    (log) =>
      log.routine_id === schedule.routine_id &&
      log.status === 'completed' &&
      log.occurrence_date >= weekStart &&
      log.occurrence_date <= weekEnd,
  ).length;

  const displayCompleted = Math.min(completed, target);
  const extra = completed > target ? completed - target : 0;

  return { completed, target, displayCompleted, extra };
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function formatScheduleSummary(schedule: RoutineScheduleRow | null): string {
  if (!schedule) return 'No schedule';
  switch (schedule.kind) {
    case 'daily':
      return 'Every day';
    case 'weekdays': {
      const days = (schedule.weekdays ?? [])
        .slice()
        .sort((a, b) => a - b)
        .map((d) => WEEKDAY_NAMES[d] ?? '')
        .filter(Boolean);
      return days.length > 0 ? days.join(', ') : 'Selected days';
    }
    case 'weekly': {
      const day = schedule.weekdays?.[0];
      return day !== undefined ? `Weekly on ${WEEKDAY_NAMES[day]}` : 'Weekly';
    }
    case 'every_n_days':
      return `Every ${schedule.interval_days ?? 2} days`;
    case 'times_per_week':
      return `${schedule.times_per_week ?? 1}× per week`;
    case 'monthly':
      return `Monthly on day ${schedule.month_day ?? 1}`;
    case 'flexible':
      return 'Flexible';
  }
}
