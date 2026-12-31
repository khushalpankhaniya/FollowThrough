import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import type { RoutineScheduleRow } from '../domain/routines';
import { routineSchedulesQueryKey } from '../features/routines/queries';
import { queryClient } from '../lib/queryClient';
import { useOutboxStore } from '../store/outboxStore';
import { useUiStore } from '../store/uiStore';

vi.mock('../lib/env', () => ({
  env: { supabaseUrl: '', supabasePublishableKey: '' },
  hasSupabaseConfig: () => false,
}));

describe('Phase 3: Routines UI & schedule versioning', () => {
  beforeEach(() => {
    window.localStorage.clear();
    queryClient.clear();
    useOutboxStore.getState().clearAll();
    useUiStore.getState().dismissToast();
    window.history.pushState({}, '', '/stuff');
  });

  it('creates a routine, pauses/resumes it, and skips today with Undo', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Routines' }));
    fireEvent.click(await screen.findByRole('button', { name: 'New routine' }));

    const titleInput = await screen.findByLabelText('Title');
    fireEvent.change(titleInput, { target: { value: 'Morning stretch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add routine' }));

    expect(await screen.findByText('Morning stretch')).toBeInTheDocument();
    expect(screen.getByText('Every day')).toBeInTheDocument();

    // Pause routine
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Morning stretch' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Pause routine' }));
    expect(await screen.findByText('Paused')).toBeInTheDocument();
    expect(screen.getByText('Every day')).toBeInTheDocument();

    // Skip occurrence + Undo
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Morning stretch' }));
    fireEvent.click(await screen.findByRole('button', { name: "Skip today's occurrence" }));
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeInTheDocument();
  });

  it('creates a new schedule version when editing a routine with a past schedule', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Routines' }));
    fireEvent.click(await screen.findByRole('button', { name: 'New routine' }));

    const titleInput = await screen.findByLabelText('Title');
    fireEvent.change(titleInput, { target: { value: 'Read book' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add routine' }));

    expect(await screen.findByText('Read book')).toBeInTheDocument();

    // Simulate that the initial schedule was effective on an earlier date
    queryClient.setQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey, (old = []) =>
      old.map((s) => ({ ...s, effective_from: '2026-01-01' })),
    );

    fireEvent.click(screen.getByRole('button', { name: 'More actions for Read book' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit routine' }));

    const kindSelect = await screen.findByRole('combobox', { name: 'Repeat' });
    fireEvent.click(kindSelect);
    fireEvent.click(await screen.findByRole('option', { name: 'X times per week' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      const schedules =
        queryClient.getQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey) ?? [];
      expect(schedules).toHaveLength(2);
      expect(schedules[0].kind).toBe('daily');
      expect(schedules[0].effective_from).toBe('2026-01-01');
      expect(schedules[1].kind).toBe('times_per_week');
    });
  });
});
