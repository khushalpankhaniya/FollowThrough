export type DayMode = 'normal' | 'light' | 'rest';

export interface WorkloadItem {
  duration_minutes: number | null;
}

export interface WorkloadSummary {
  plannedMinutes: number;
  effectiveCapacity: number;
  baseCapacity: number;
  dayMode: DayMode;
  unestimatedCount: number;
  isOverloaded: boolean;
}

/**
 * Planned minutes = sum of durations of the day's open and completed items.
 * Items with no duration are counted separately, never guessed.
 * Light day halves base capacity; Rest day sets capacity to 0.
 */
export function computeWorkload(
  items: WorkloadItem[],
  baseCapacityMinutes: number,
  dayMode: DayMode,
): WorkloadSummary {
  const effectiveCapacity =
    dayMode === 'rest'
      ? 0
      : dayMode === 'light'
        ? Math.floor(baseCapacityMinutes / 2)
        : baseCapacityMinutes;

  let plannedMinutes = 0;
  let unestimatedCount = 0;

  for (const item of items) {
    if (item.duration_minutes === null || item.duration_minutes === undefined) {
      unestimatedCount += 1;
    } else {
      plannedMinutes += item.duration_minutes;
    }
  }

  return {
    plannedMinutes,
    effectiveCapacity,
    baseCapacity: baseCapacityMinutes,
    dayMode,
    unestimatedCount,
    isOverloaded: plannedMinutes > effectiveCapacity,
  };
}
