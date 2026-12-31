import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { formatDisplayDate, formatLocalDate } from '../domain/dates';
import { addDays, getMonthGrid } from '../domain/plan';
import { selectRecoveryItems } from '../domain/recovery';
import {
  dailyFocusQueryKey,
  dailyPlansQueryKey,
  profileQueryKey,
} from '../features/plan/queries';
import { DEFAULT_PROFILE } from '../features/plan/repository';
import { tasksQueryKey } from '../features/tasks/queries';
import type { TaskRow } from '../features/tasks/repository';
import { queryClient } from '../lib/queryClient';
import { useOutboxStore } from '../store/outboxStore';
import { useUiStore } from '../store/uiStore';

vi.mock('../lib/env', () => ({
  env: { supabaseUrl: '', supabasePublishableKey: '' },
  hasSupabaseConfig: () => false,
}));

function makeTask(overrides: Partial<TaskRow>): TaskRow {
  return {
    id: 't-1',
    list_id: null,
    title: 'Sample task',
    notes: null,
    status: 'open',
    priority: 'normal',
    scheduled_date: null,
    scheduled_time: null,
    reminder_at: null,
    duration_minutes: 30,
    checklist: [],
    parent_id: null,
    move_count: 0,
    completed_at: null,
    archived_at: null,
    deleted_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe('Phase 5: Plan (Week & Month) and Recovery', () => {
  const todayStr = formatLocalDate(new Date());
  const yesterdayStr = addDays(todayStr, -1);
  const tomorrowStr = addDays(todayStr, 1);

  beforeEach(() => {
    window.localStorage.clear();
    queryClient.clear();
    useOutboxStore.getState().clearAll();
    useUiStore.getState().dismissToast();
  });

  it('switches between Week (default) and Month views, navigates months, and moves Inbox task to day', async () => {
    window.history.pushState({}, '', '/plan');

    queryClient.setQueryData(profileQueryKey, DEFAULT_PROFILE);
    queryClient.setQueryData(tasksQueryKey, [
      makeTask({ id: 't-inbox', title: 'Pack bag', scheduled_date: null }),
      makeTask({ id: 't-tmrw', title: 'Dentist', scheduled_date: tomorrowStr }),
    ]);

    render(<App />);

    // Week tab is selected by default
    const weekTab = await screen.findByRole('tab', { name: 'Week' });
    expect(weekTab).toHaveAttribute('aria-selected', 'true');

    // Switch to Month view
    fireEvent.click(screen.getByRole('tab', { name: 'Month' }));
    expect(await screen.findByRole('button', { name: 'Previous month' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeInTheDocument();

    // Tap tomorrow in Month grid
    fireEvent.click(screen.getByRole('button', { name: tomorrowStr }));
    expect(await screen.findByText('Dentist')).toBeInTheDocument();

    // Move Inbox task to selected day via Add from Inbox
    fireEvent.click(screen.getByRole('button', { name: /Add from Inbox/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Move to day' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(screen.getByText('Pack bag')).toBeInTheDocument();
    });

    // Jump back to Today
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(await screen.findByText(`Items for ${formatDisplayDate(todayStr)}`)).toBeInTheDocument();
  });

  it('builds a valid month calendar grid', () => {
    const grid = getMonthGrid(2026, 1, 1); // Feb 2026, Monday start
    expect(grid.length % 7).toBe(0);
    expect(grid.filter((c) => c.inMonth)).toHaveLength(28);
  });

  it('shows max 3 recovery items, never includes Inbox, and supports Dismiss', async () => {
    const tasks: TaskRow[] = [
      makeTask({ id: 'r-1', title: 'Missed 1', scheduled_date: addDays(todayStr, -1) }),
      makeTask({ id: 'r-2', title: 'Missed 2', scheduled_date: addDays(todayStr, -2) }),
      makeTask({ id: 'r-3', title: 'Missed 3', scheduled_date: addDays(todayStr, -3) }),
      makeTask({ id: 'r-4', title: 'Missed 4', scheduled_date: addDays(todayStr, -4) }),
      makeTask({ id: 'r-inbox', title: 'Inbox never overdue', scheduled_date: null }),
    ];

    const domainItems = selectRecoveryItems({
      todayStr,
      tasks,
      routines: [],
      schedules: [],
      logs: [],
    });
    expect(domainItems).toHaveLength(4);
    expect(domainItems.some((i) => i.id === 'task:r-inbox')).toBe(false);

    window.history.pushState({}, '', '/today');
    queryClient.setQueryData(profileQueryKey, DEFAULT_PROFILE);
    queryClient.setQueryData(dailyPlansQueryKey, []);
    queryClient.setQueryData(dailyFocusQueryKey, []);
    queryClient.setQueryData(tasksQueryKey, tasks);

    render(<App />);

    expect(await screen.findByText('Still on your list')).toBeInTheDocument();
    expect(screen.getByText('Missed 1')).toBeInTheDocument();
    expect(screen.getByText('Missed 3')).toBeInTheDocument();
    expect(screen.queryByText('Missed 4')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review all (4)' })).toBeInTheDocument();

    // Dismiss card for today
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(screen.queryByText('Still on your list')).not.toBeInTheDocument();
    });
  });

  it('keeps yesterday task recoverable until moved to today and skips routines on Rest days', () => {
    const items = selectRecoveryItems({
      todayStr,
      tasks: [makeTask({ id: 'y-1', title: 'Yesterday item', scheduled_date: yesterdayStr })],
      routines: [
        {
          id: 'r-daily',
          list_id: null,
          title: 'Daily walk',
          notes: null,
          priority: 'normal',
          scheduled_time: null,
          reminder_time: null,
          duration_minutes: 15,
          paused_at: null,
          archived_at: null,
          deleted_at: null,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
        },
      ],
      schedules: [
        {
          id: 's-1',
          routine_id: 'r-daily',
          effective_from: '2026-01-01',
          kind: 'daily',
          weekdays: null,
          interval_days: null,
          times_per_week: null,
          month_day: null,
        },
      ],
      logs: [],
      dailyPlans: [
        {
          plan_date: yesterdayStr,
          day_mode: 'rest',
          capacity_minutes: null,
          recovery_dismissed: false,
          note: '',
        },
      ],
      lookbackDays: 1,
    });
    expect(items.map((i) => i.id)).toEqual(['task:y-1']);
  });
});
