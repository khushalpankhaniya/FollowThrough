import { describe, expect, it } from 'vitest';
import {
  getActiveSchedule,
  getWeeklyTargetProgress,
  occursOn,
  type RoutineLogRow,
  type RoutineScheduleRow,
} from '../domain/routines';

function makeSchedule(
  overrides: Partial<RoutineScheduleRow> & Pick<RoutineScheduleRow, 'kind'>,
): RoutineScheduleRow {
  return {
    id: 'sched-1',
    routine_id: 'routine-1',
    effective_from: '2026-01-01',
    weekdays: null,
    interval_days: null,
    times_per_week: null,
    month_day: null,
    ...overrides,
  };
}

describe('Domain: routines recurrence & weekly counts', () => {
  it('1. daily occurs every day on or after effective_from', () => {
    const sched = makeSchedule({ kind: 'daily', effective_from: '2026-03-10' });
    expect(occursOn(sched, '2026-03-09')).toBe(false);
    expect(occursOn(sched, '2026-03-10')).toBe(true);
    expect(occursOn(sched, '2026-03-15')).toBe(true);
  });

  it('2. weekdays occurs only on chosen weekdays', () => {
    // 2026-03-09 is Monday (1), 2026-03-10 is Tuesday (2), 2026-03-11 is Wednesday (3)
    const sched = makeSchedule({
      kind: 'weekdays',
      effective_from: '2026-03-01',
      weekdays: [1, 3, 5],
    });
    expect(occursOn(sched, '2026-03-09')).toBe(true);
    expect(occursOn(sched, '2026-03-10')).toBe(false);
    expect(occursOn(sched, '2026-03-11')).toBe(true);
  });

  it('3. every_n_days counts from effective_from', () => {
    const sched = makeSchedule({
      kind: 'every_n_days',
      effective_from: '2026-03-01',
      interval_days: 3,
    });
    expect(occursOn(sched, '2026-03-01')).toBe(true);
    expect(occursOn(sched, '2026-03-02')).toBe(false);
    expect(occursOn(sched, '2026-03-03')).toBe(false);
    expect(occursOn(sched, '2026-03-04')).toBe(true);
    expect(occursOn(sched, '2026-03-07')).toBe(true);
  });

  it('4. times_per_week has no fixed daily occurrence and counts weekly sessions including extras', () => {
    const sched = makeSchedule({
      kind: 'times_per_week',
      effective_from: '2026-03-01',
      times_per_week: 3,
    });
    expect(occursOn(sched, '2026-03-09')).toBe(false);

    const logs: RoutineLogRow[] = [
      {
        id: 'log-1',
        routine_id: 'routine-1',
        occurrence_date: '2026-03-09', // Monday
        seq: 1,
        status: 'completed',
        moved_to: null,
        completed_at: '2026-03-09T09:00:00Z',
        created_at: '2026-03-09T09:00:00Z',
      },
      {
        id: 'log-2',
        routine_id: 'routine-1',
        occurrence_date: '2026-03-09', // Same day, 2nd session
        seq: 2,
        status: 'completed',
        moved_to: null,
        completed_at: '2026-03-09T18:00:00Z',
        created_at: '2026-03-09T18:00:00Z',
      },
      {
        id: 'log-3',
        routine_id: 'routine-1',
        occurrence_date: '2026-03-11', // Wednesday
        seq: 1,
        status: 'completed',
        moved_to: null,
        completed_at: '2026-03-11T10:00:00Z',
        created_at: '2026-03-11T10:00:00Z',
      },
      {
        id: 'log-4',
        routine_id: 'routine-1',
        occurrence_date: '2026-03-13', // Friday (4th session -> 1 extra)
        seq: 1,
        status: 'completed',
        moved_to: null,
        completed_at: '2026-03-13T10:00:00Z',
        created_at: '2026-03-13T10:00:00Z',
      },
      {
        id: 'log-5',
        routine_id: 'routine-1',
        occurrence_date: '2026-03-14', // Skipped does not count
        seq: 1,
        status: 'skipped',
        moved_to: null,
        completed_at: null,
        created_at: '2026-03-14T10:00:00Z',
      },
    ];

    const progress = getWeeklyTargetProgress(sched, logs, '2026-03-12', 1);
    expect(progress).toEqual({
      completed: 4,
      target: 3,
      displayCompleted: 3,
      extra: 1,
    });
  });

  it('5. weekly occurs on the single chosen weekday', () => {
    // 2026-03-15 is Sunday (0)
    const sched = makeSchedule({
      kind: 'weekly',
      effective_from: '2026-03-01',
      weekdays: [0],
    });
    expect(occursOn(sched, '2026-03-14')).toBe(false);
    expect(occursOn(sched, '2026-03-15')).toBe(true);
  });

  it('6. monthly clamps day 29-31 to the last day of shorter months (including leap years)', () => {
    const sched = makeSchedule({
      kind: 'monthly',
      effective_from: '2024-01-01',
      month_day: 31,
    });
    // 2024 is a leap year -> Feb has 29 days
    expect(occursOn(sched, '2024-02-28')).toBe(false);
    expect(occursOn(sched, '2024-02-29')).toBe(true);
    // 2026 is not a leap year -> Feb has 28 days
    expect(occursOn(sched, '2026-02-28')).toBe(true);
    // April has 30 days
    expect(occursOn(sched, '2026-04-30')).toBe(true);
    expect(occursOn(sched, '2026-05-30')).toBe(false);
    expect(occursOn(sched, '2026-05-31')).toBe(true);
  });

  it('picks the latest schedule version effective on or before the date without rewriting history', () => {
    const v1 = makeSchedule({ id: 'v1', kind: 'daily', effective_from: '2026-03-01' });
    const v2 = makeSchedule({
      id: 'v2',
      kind: 'times_per_week',
      effective_from: '2026-03-15',
      times_per_week: 3,
    });

    expect(getActiveSchedule([v1, v2], '2026-03-10')?.id).toBe('v1');
    expect(getActiveSchedule([v1, v2], '2026-03-15')?.id).toBe('v2');
    expect(getActiveSchedule([v1, v2], '2026-03-20')?.id).toBe('v2');
  });
});
