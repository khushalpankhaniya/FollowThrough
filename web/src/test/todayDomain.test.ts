import { describe, expect, it } from 'vitest';
import { selectTodayItems } from '../domain/today';
import { computeWorkload } from '../domain/workload';
import type { Database } from '../types/database';

type TaskRow = Database['public']['Tables']['tasks']['Row'];
type RoutineRow = Database['public']['Tables']['routines']['Row'];
type RoutineScheduleRow = Database['public']['Tables']['routine_schedules']['Row'];

function makeTask(overrides: Partial<TaskRow>): TaskRow {
  return {
    id: 't-1',
    list_id: null,
    title: 'Task',
    notes: null,
    status: 'open',
    priority: 'normal',
    scheduled_date: '2026-03-10',
    scheduled_time: null,
    reminder_at: null,
    duration_minutes: null,
    checklist: [],
    parent_id: null,
    move_count: 0,
    completed_at: null,
    archived_at: null,
    deleted_at: null,
    created_at: '2026-03-10T00:00:00Z',
    updated_at: '2026-03-10T00:00:00Z',
    ...overrides,
  };
}

describe('Domain: Today & workload', () => {
  it('computes workload, counts unestimated items separately, and halves capacity in light mode', () => {
    const items = [
      { duration_minutes: 45 },
      { duration_minutes: 60 },
      { duration_minutes: null },
    ];

    const normal = computeWorkload(items, 180, 'normal');
    expect(normal).toEqual({
      plannedMinutes: 105,
      effectiveCapacity: 180,
      baseCapacity: 180,
      dayMode: 'normal',
      unestimatedCount: 1,
      isOverloaded: false,
    });

    const light = computeWorkload(items, 180, 'light');
    expect(light.effectiveCapacity).toBe(90);
    expect(light.isOverloaded).toBe(true);
  });

  it('selects only relevant items for today, sorts timed items, and excludes inbox/future/paused', () => {
    const tasks: TaskRow[] = [
      makeTask({ id: 't-inbox', title: 'Inbox task', scheduled_date: null }),
      makeTask({ id: 't-future', title: 'Tomorrow task', scheduled_date: '2026-03-11' }),
      makeTask({ id: 't-skipped', title: 'Skipped', status: 'skipped' }),
      makeTask({ id: 't-late', title: 'Late meeting', scheduled_time: '15:00', duration_minutes: 30 }),
      makeTask({ id: 't-early', title: 'Early call', scheduled_time: '09:00', duration_minutes: 15 }),
      makeTask({ id: 't-any', title: 'Anytime task' }),
      makeTask({ id: 't-done', title: 'Done task', status: 'completed', duration_minutes: 20 }),
    ];

    const routines: RoutineRow[] = [
      {
        id: 'r-daily',
        list_id: null,
        title: 'Daily routine',
        notes: null,
        priority: 'normal',
        scheduled_time: null,
        reminder_time: null,
        duration_minutes: 10,
        paused_at: null,
        archived_at: null,
        deleted_at: null,
        created_at: '2026-03-01T00:00:00Z',
        updated_at: '2026-03-01T00:00:00Z',
      },
      {
        id: 'r-paused',
        list_id: null,
        title: 'Paused routine',
        notes: null,
        priority: 'normal',
        scheduled_time: null,
        reminder_time: null,
        duration_minutes: 10,
        paused_at: '2026-03-05T00:00:00Z',
        archived_at: null,
        deleted_at: null,
        created_at: '2026-03-01T00:00:00Z',
        updated_at: '2026-03-01T00:00:00Z',
      },
    ];

    const schedules: RoutineScheduleRow[] = [
      {
        id: 's-1',
        routine_id: 'r-daily',
        effective_from: '2026-03-01',
        kind: 'daily',
        weekdays: null,
        interval_days: null,
        times_per_week: null,
        month_day: null,
      },
      {
        id: 's-2',
        routine_id: 'r-paused',
        effective_from: '2026-03-01',
        kind: 'daily',
        weekdays: null,
        interval_days: null,
        times_per_week: null,
        month_day: null,
      },
    ];

    const result = selectTodayItems({
      todayStr: '2026-03-10',
      tasks,
      routines,
      schedules,
      logs: [],
      focusRows: [],
    });

    expect(result.timedTasks.map((t) => t.id)).toEqual(['t-early', 't-late']);
    expect(result.anytimeTasks.map((t) => t.id)).toEqual(['t-any']);
    expect(result.anytimeRoutines.map((r) => r.routine.id)).toEqual(['r-daily']);
    expect(result.completedTasks.map((t) => t.id)).toEqual(['t-done']);
    expect(result.doneCount).toBe(1);
    expect(result.totalCount).toBe(5);
  });
});
