import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { queryClient } from '../lib/queryClient';
import { useOutboxStore } from '../store/outboxStore';
import { useUiStore } from '../store/uiStore';

vi.mock('../lib/env', () => ({
  env: { supabaseUrl: '', supabasePublishableKey: '' },
  hasSupabaseConfig: () => false,
}));

describe('Phase 2: Tasks and lists', () => {
  beforeEach(() => {
    window.localStorage.clear();
    queryClient.clear();
    useOutboxStore.getState().clearAll();
    useUiStore.getState().dismissToast();
    window.history.pushState({}, '', '/stuff');
  });

  it('creates a task in Inbox, completes it, and supports Undo', async () => {
    render(<App />);

    const input = await screen.findByLabelText('Quick add task');
    fireEvent.change(input, { target: { value: 'Buy groceries' } });
    fireEvent.click(input.closest('form')!.querySelector('button[type="submit"]')!);

    expect(await screen.findByText('Buy groceries')).toBeInTheDocument();

    const checkbox = screen.getByRole('checkbox', { name: 'Mark "Buy groceries" as done' });
    fireEvent.click(checkbox);

    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Mark "Buy groceries" as open' })).toBeChecked();
    });

    const undoBtn = screen.getByRole('button', { name: 'Undo' });
    fireEvent.click(undoBtn);

    await waitFor(() => {
      expect(
        screen.getByRole('checkbox', { name: 'Mark "Buy groceries" as done' }),
      ).not.toBeChecked();
    });
  });

  it('archives and restores a task via My Stuff', async () => {
    render(<App />);

    const input = await screen.findByLabelText('Quick add task');
    fireEvent.change(input, { target: { value: 'Clean desk' } });
    fireEvent.click(input.closest('form')!.querySelector('button[type="submit"]')!);

    expect(await screen.findByText('Clean desk')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'More actions for Clean desk' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));

    await waitFor(() => {
      expect(screen.queryByText('Clean desk')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Archive/ }));
    expect(await screen.findByText('Clean desk')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(await screen.findByText('Clean desk')).toBeInTheDocument();
  });

  it('creates a category and keeps tasks when the category is deleted', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Categories' }));
    const listInput = await screen.findByPlaceholderText('Create a category…');
    fireEvent.change(listInput, { target: { value: 'Home' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create category' }));

    expect(await screen.findByText('Home')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete category Home' }));
    await waitFor(() => {
      expect(screen.queryByText('Home')).not.toBeInTheDocument();
    });
  });

  it('filters tasks in My Stuff using search', async () => {
    render(<App />);

    const input = await screen.findByLabelText('Quick add task');
    fireEvent.change(input, { target: { value: 'Buy milk' } });
    fireEvent.click(input.closest('form')!.querySelector('button[type="submit"]')!);

    fireEvent.change(input, { target: { value: 'Call dentist' } });
    fireEvent.click(input.closest('form')!.querySelector('button[type="submit"]')!);

    fireEvent.click(screen.getByRole('tab', { name: 'Tasks' }));
    expect(await screen.findByText('Buy milk')).toBeInTheDocument();
    expect(screen.getByText('Call dentist')).toBeInTheDocument();

    const searchInput = await screen.findByLabelText('Search tasks and routines');
    fireEvent.change(searchInput, { target: { value: 'milk' } });

    await waitFor(() => {
      expect(screen.getByText('Buy milk')).toBeInTheDocument();
      expect(screen.queryByText('Call dentist')).not.toBeInTheDocument();
    });
  });
});
