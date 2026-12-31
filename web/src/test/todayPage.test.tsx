import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { formatLocalDate } from '../domain/dates';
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

describe('Phase 4: Today screen', () => {
  const todayStr = formatLocalDate(new Date());

  beforeEach(() => {
    window.localStorage.clear();
    queryClient.clear();
    useOutboxStore.getState().clearAll();
    useUiStore.getState().dismissToast();
    window.history.pushState({}, '', '/today');

    const sampleTasks: TaskRow[] = [
      {
        id: 't-today-1',
        list_id: null,
        title: 'Write report',
        notes: null,
        status: 'open',
        priority: 'normal',
        scheduled_date: todayStr,
        scheduled_time: '09:30',
        reminder_at: null,
        duration_minutes: 100,
        checklist: [],
        parent_id: null,
        move_count: 0,
        completed_at: null,
        archived_at: null,
        deleted_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 't-inbox-1',
        list_id: null,
        title: 'Inbox only item',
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
      },
    ];

    queryClient.setQueryData(profileQueryKey, DEFAULT_PROFILE);
    queryClient.setQueryData(dailyPlansQueryKey, []);
    queryClient.setQueryData(dailyFocusQueryKey, []);
    queryClient.setQueryData(tasksQueryKey, sampleTasks);
  });

  it('shows only today items, opens details on tap, and moves completed task to collapsed Completed', async () => {
    render(<App />);

    expect(await screen.findByText('Write report')).toBeInTheDocument();
    expect(screen.queryByText('Inbox only item')).not.toBeInTheDocument();
    expect(screen.getByText(/0 of 1 completed/)).toBeInTheDocument();
    expect(screen.getByText(/100 min planned/)).toBeInTheDocument();

    // Today time calendar renders by default with hour grid & toggle
    expect(screen.getByRole('region', { name: 'Today time calendar' })).toBeInTheDocument();
    expect(screen.getByText('8 AM')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Timeline' }));
    expect(screen.queryByRole('region', { name: 'Today time calendar' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(screen.getByRole('region', { name: 'Today time calendar' })).toBeInTheDocument();

    // Tapping task row opens details sheet
    fireEvent.click(screen.getByRole('button', { name: /^Write report/ }));
    expect(await screen.findByRole('dialog', { name: 'Task details' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    // Complete task -> moves into collapsed Completed(1)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mark "Write report" as done' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Completed \(1\)/ })).toBeInTheDocument();
    });
  });

  it('shows Today time calendar even when Today only has an anytime task', async () => {
    const todayStr = formatLocalDate(new Date());
    queryClient.setQueryData(tasksQueryKey, [
      {
        id: 't-any-1',
        list_id: null,
        title: 'Anytime task',
        notes: null,
        status: 'open',
        priority: 'normal',
        scheduled_date: todayStr,
        scheduled_time: null,
        reminder_at: null,
        duration_minutes: 20,
        checklist: [],
        parent_id: null,
        move_count: 0,
        completed_at: null,
        archived_at: null,
        deleted_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ]);

    render(<App />);

    expect(await screen.findByText('Anytime task')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Today time calendar' })).toBeInTheDocument();
    expect(screen.getByText('No timed tasks yet')).toBeInTheDocument();

    // Switching to Timeline keeps the toggle visible and allows switching back to Calendar
    fireEvent.click(screen.getByRole('button', { name: 'Timeline' }));
    expect(screen.getByText('No timed tasks scheduled for today.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(screen.getByRole('region', { name: 'Today time calendar' })).toBeInTheDocument();
  });
});
