import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { formatLocalDate } from '../domain/dates';
import { dailyPlansQueryKey, profileQueryKey } from '../features/plan/queries';
import { DEFAULT_PROFILE } from '../features/plan/repository';
import { weeklyReviewsQueryKey } from '../features/progress/queries';
import {
  routineLogsQueryKey,
  routineSchedulesQueryKey,
  routinesQueryKey,
} from '../features/routines/queries';
import { tasksQueryKey } from '../features/tasks/queries';
import { queryClient } from '../lib/queryClient';
import { useOutboxStore } from '../store/outboxStore';
import { useUiStore } from '../store/uiStore';

vi.mock('../lib/env', () => ({
  env: { supabaseUrl: '', supabasePublishableKey: '' },
  hasSupabaseConfig: () => false,
}));

describe('Phase 6: Progress screen', () => {
  const todayStr = formatLocalDate(new Date());

  beforeEach(() => {
    window.localStorage.clear();
    queryClient.clear();
    useOutboxStore.getState().clearAll();
    useUiStore.getState().dismissToast();
    window.history.pushState({}, '', '/progress');

    queryClient.setQueryData(profileQueryKey, DEFAULT_PROFILE);
    queryClient.setQueryData(tasksQueryKey, [
      {
        id: 't-done-1',
        list_id: null,
        title: 'Shipped feature',
        notes: null,
        status: 'completed',
        priority: 'normal',
        scheduled_date: todayStr,
        scheduled_time: null,
        reminder_at: null,
        duration_minutes: 30,
        checklist: [],
        parent_id: null,
        move_count: 0,
        completed_at: new Date().toISOString(),
        archived_at: null,
        deleted_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ]);
    queryClient.setQueryData(routinesQueryKey, []);
    queryClient.setQueryData(routineSchedulesQueryKey, []);
    queryClient.setQueryData(routineLogsQueryKey, []);
    queryClient.setQueryData(dailyPlansQueryKey, [
      {
        plan_date: todayStr,
        day_mode: 'normal',
        capacity_minutes: null,
        recovery_dismissed: false,
        note: 'Focused morning',
      },
    ]);
    queryClient.setQueryData(weeklyReviewsQueryKey, []);
  });

  it('displays summary metrics and weekly comparison without weekly reflection', async () => {
    render(<App />);

    expect(await screen.findByText('task(s) completed this week')).toBeInTheDocument();
    expect(screen.getByText('active day(s)')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'History' })).not.toBeInTheDocument();
    expect(screen.queryByText('Weekly reflection')).not.toBeInTheDocument();
    expect(screen.getByText('Weekly comparison')).toBeInTheDocument();
  });
});
