import { describe, expect, it } from 'vitest';
import {
  buildActivityCalendar,
  buildHistoryFeed,
  computeProgressSummary,
} from '../domain/progress';
import type { RoutineLogRow, RoutineScheduleRow } from '../domain/routines';
import type { Database } from '../types/database';

type TaskRow = Database['public']['Tables']['tasks']['Row'];
type RoutineRow = Database['public']['Tables']['routines']['Row'];
type DailyPlanRow = Database['public']['Tables']['daily_plans']['Row'];

function makeTask(overrides: Partial<TaskRow>): TaskRow {
  return {
    id: 't-1',
    list_id: null,
    title: 'Task',
    notes: null,
    status: 'completed',
    priority: 'normal',
    scheduled_date: '2026-03-11',
    scheduled_time: null,
    reminder_at: null,
    duration_minutes: null,
    checklist: [],
    parent_id: null,
    move_count: 0,
    completed_at: null,
    archived_at: null,
    deleted_at: null,
    created_at: '2026-03-11T00:00:00Z',
    updated_at: '2026-03-11T00:00:00Z',
    ...overrides,
  };
}

describe('Domain: Phase 6 Progress', () => {
  it('computes hand-counted weekly summary, routine consistency, heatmap, and history', () => {
    // 2026-03-11 is Wednesday; Monday-start week is 2026-03-09 .. 2026-03-15
    const tasks: TaskRow[] = [
      makeTask({ id: 't-1', title: 'Write spec', scheduled_date: '2026-03-10' }),
      makeTask({ id: 't-2', title: 'Pay rent', scheduled_date: '2026-03-11' }),
      makeTask({ id: 't-old', title: 'Last week task', scheduled_date: '2026-03-04' }),
      makeTask({ id: 't-open', title: 'Open task', status: 'open', scheduled_date: '2026-03-11' }),
    ];

    const routines: RoutineRow[] = [
      {
        id: 'r-1',
        list_id: null,
        title: 'Workout',
        notes: null,
        priority: 'normal',
        scheduled_time: null,
        reminder_time: null,
        duration_minutes: 30,
        paused_at: null,
        archived_at: null,
        deleted_at: null,
        created_at: '2026-03-01T00:00:00Z',
        updated_at: '2026-03-01T00:00:00Z',
      },
    ];

    const schedules: RoutineScheduleRow[] = [
      {
        id: 's-1',
        routine_id: 'r-1',
        effective_from: '2026-03-01',
        kind: 'times_per_week',
        weekdays: null,
        interval_days: null,
        times_per_week: 3,
        month_day: null,
      },
    ];

    const logs: RoutineLogRow[] = [
      {
        id: 'l-1',
        routine_id: 'r-1',
        occurrence_date: '2026-03-09',
        seq: 1,
        status: 'completed',
        moved_to: null,
        completed_at: '2026-03-09T09:00:00Z',
        created_at: '2026-03-09T09:00:00Z',
      },
      {
        id: 'l-2',
        routine_id: 'r-1',
        occurrence_date: '2026-03-11',
        seq: 1,
        status: 'partial',
        moved_to: null,
        completed_at: '2026-03-11T09:00:00Z',
        created_at: '2026-03-11T09:00:00Z',
      },
      {
        id: 'l-3',
        routine_id: 'r-1',
        occurrence_date: '2026-03-10',
        seq: 1,
        status: 'skipped',
        moved_to: null,
        completed_at: null,
        created_at: '2026-03-10T09:00:00Z',
      },
    ];

    const summary = computeProgressSummary({
      todayStr: '2026-03-11',
      weekStartsOn: 1,
      tasks,
      routines,
      schedules,
      logs,
    });

    expect(summary.activeDaysThisWeek).toBe(3);
    expect(summary.tasksCompletedThisWeek).toBe(2);
    expect(summary.tasksCompletedTotal).toBe(3);
    expect(summary.routineSessionsThisWeek).toBe(2);
    expect(summary.weeklyTargets[0].completed).toBe(1);
    expect(summary.weeklyTargets[0].target).toBe(3);
    expect(summary.routineConsistency[0]).toMatchObject({
      completedThisWeek: 1,
      partialThisWeek: 1,
      totalSessions: 2,
    });

    const calendar = buildActivityCalendar({
      todayStr: '2026-03-11',
      daysCount: 7,
      tasks,
      logs,
    });
    expect(calendar).toHaveLength(7);
    const mar11 = calendar.find((c) => c.dateStr === '2026-03-11');
    expect(mar11?.count).toBe(2); // 1 completed task + 1 partial routine

    const dailyPlans: DailyPlanRow[] = [
      {
        plan_date: '2026-03-10',
        day_mode: 'light',
        capacity_minutes: null,
        recovery_dismissed: false,
        note: 'Good steady day',
      },
    ];

    const feed = buildHistoryFeed({ tasks, routines, logs, dailyPlans });
    expect(feed).toHaveLength(7); // 3 completed tasks + 3 logs + 1 check-in note

    const searched = buildHistoryFeed({
      tasks,
      routines,
      logs,
      dailyPlans,
      searchQuery: 'steady',
    });
    expect(searched).toHaveLength(1);
    expect(searched[0].kind).toBe('checkin');
  });
});
