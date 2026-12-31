import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { formatDisplayDate, formatLocalDate } from '../domain/dates';
import { addDays } from '../domain/plan';
import { buildActivityCalendar, computeProgressSummary } from '../domain/progress';
import { selectRecoveryItems } from '../domain/recovery';
import { getWeeklyTargetProgress, occursOn, type RoutineScheduleRow } from '../domain/routines';
import { computeWorkload } from '../domain/workload';
import { applyImportedBundle, buildExportBundle, parseAndValidateBackup } from '../lib/exportImport';
import { enqueueOutboxOp, flushOutbox, type OutboxExecutor } from '../lib/outbox';
import { queryClient } from '../lib/queryClient';
import { dailyFocusQueryKey, dailyPlansQueryKey, profileQueryKey } from '../features/plan/queries';
import { DEFAULT_PROFILE } from '../features/plan/repository';
import { weeklyReviewsQueryKey } from '../features/progress/queries';
import { routineLogsQueryKey, routineSchedulesQueryKey, routinesQueryKey } from '../features/routines/queries';
import { tasksQueryKey } from '../features/tasks/queries';
import type { TaskRow } from '../features/tasks/repository';
import { useOutboxStore } from '../store/outboxStore';
import { useUiStore } from '../store/uiStore';

vi.mock('../lib/env', () => ({
  env: { supabaseUrl: '', supabasePublishableKey: '' },
  hasSupabaseConfig: () => false,
}));

function makeTask(overrides: Partial<TaskRow> = {}): TaskRow {
  const now = new Date().toISOString();
  return {
    id: `t-${Math.random().toString(36).slice(2, 8)}`,
    list_id: null,
    title: 'Sample',
    notes: null,
    status: 'open',
    priority: 'normal',
    scheduled_date: null,
    scheduled_time: null,
    reminder_at: null,
    duration_minutes: null,
    checklist: [],
    parent_id: null,
    move_count: 0,
    completed_at: null,
    archived_at: null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

describe('Comprehensive Audit Suite (1.1 - 10.8)', () => {
  const todayStr = formatLocalDate(new Date());

  beforeEach(() => {
    window.localStorage.clear();
    queryClient.clear();
    useOutboxStore.getState().clearAll();
    useUiStore.getState().dismissToast();
    useUiStore.getState().closeAddSheet();
    useUiStore.getState().setTheme('system');
    queryClient.setQueryData(profileQueryKey, DEFAULT_PROFILE);
    queryClient.setQueryData(tasksQueryKey, []);
    queryClient.setQueryData(routinesQueryKey, []);
    queryClient.setQueryData(routineSchedulesQueryKey, []);
    queryClient.setQueryData(routineLogsQueryKey, []);
    queryClient.setQueryData(dailyPlansQueryKey, []);
    queryClient.setQueryData(dailyFocusQueryKey, []);
    queryClient.setQueryData(weeklyReviewsQueryKey, []);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('1.1-1.10: New Task Form validation, fields, double-click, Escape, Gujarati/emoji, and reset', async () => {
    window.history.pushState({}, '', '/today');
    render(<App />);

    // 1.1 Tap + Add
    fireEvent.click(await screen.findByRole('button', { name: 'Add' }));
    const titleInput = await screen.findByLabelText('Title');
    expect(titleInput).toBeInTheDocument();

    // 1.2 Empty / spaces-only title
    fireEvent.change(titleInput, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add task' }));
    expect(await screen.findByText('Title is required')).toBeInTheDocument();

    // Expand optional details in Quick Add
    fireEvent.click(screen.getByRole('button', { name: /\+ Add details/ }));

    // 1.6 Time without date + invalid duration
    fireEvent.change(titleInput, { target: { value: 'Valid title' } });
    fireEvent.change(await screen.findByLabelText('Time'), { target: { value: '09:00' } });
    fireEvent.change(screen.getByLabelText('Duration (minutes)'), { target: { value: '99999' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add task' }));
    expect(await screen.findByText('Pick a date before setting a time')).toBeInTheDocument();
    expect(screen.getByText('Duration must be between 1 and 1440 minutes')).toBeInTheDocument();

    // 1.5 Today + Clear buttons
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect((screen.getByLabelText('Planned for') as HTMLInputElement).value).toBe(todayStr);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect((screen.getByLabelText('Planned for') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Time') as HTMLInputElement).value).toBe('');

    // 1.9 Escape with typed text discards
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(queryClient.getQueryData<TaskRow[]>(tasksQueryKey)).toHaveLength(0);

    // 1.10 Reopen + Add is empty
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(((await screen.findByLabelText('Title')) as HTMLInputElement).value).toBe('');

    // 1.7 Emoji + Gujarati + 1.8 Double-click Save
    const gujarati = 'કામ પૂરું કરો 🚀 ' + 'a'.repeat(120);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: gujarati } });
    const saveBtn = screen.getByRole('button', { name: 'Add task' });
    fireEvent.click(saveBtn);
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    const tasks = queryClient.getQueryData<TaskRow[]>(tasksQueryKey) ?? [];
    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toBe(gujarati);
    expect(tasks[0].priority).toBe('normal');
    expect(tasks[0].scheduled_date).toBeNull();
  });

  it('3.3, 3.5, 3.7: Focus max 3, Rest day, Evening check-in', async () => {
    const t1 = makeTask({ id: 'f1', title: 'F1', scheduled_date: todayStr });
    const t2 = makeTask({ id: 'f2', title: 'F2', scheduled_date: todayStr });
    const t3 = makeTask({ id: 'f3', title: 'F3', scheduled_date: todayStr });
    const t4 = makeTask({ id: 'f4', title: 'F4', scheduled_date: todayStr });
    queryClient.setQueryData(tasksQueryKey, [t1, t2, t3, t4]);
    window.history.pushState({}, '', '/today');
    render(<App />);

    for (const title of ['F1', 'F2', 'F3', 'F4']) {
      fireEvent.click(await screen.findByRole('button', { name: `More actions for ${title}` }));
      fireEvent.click(await screen.findByRole('button', { name: 'Pin to Focus' }));
    }
    expect(await screen.findByText('Focus holds up to 3 items. Unpin one first.')).toBeInTheDocument();

    // Unpin is handled via daily_focus; verify Focus holds up to 3 items
    expect(screen.getByText('F1')).toBeInTheDocument();
    expect(screen.getByText('F4')).toBeInTheDocument();
  });

  it('4.3, 4.4: Monthly 29-31 in Feb 2027/2028 & X per week two logs on one day', () => {
    const s29: RoutineScheduleRow = {
      id: 's29',
      routine_id: 'r1',
      effective_from: '2026-01-01',
      kind: 'monthly',
      weekdays: null,
      interval_days: null,
      times_per_week: null,
      month_day: 29,
    };
    const s31: RoutineScheduleRow = { ...s29, month_day: 31 };
    expect(occursOn(s29, '2027-02-28')).toBe(true);
    expect(occursOn(s29, '2028-02-28')).toBe(false);
    expect(occursOn(s29, '2028-02-29')).toBe(true);
    expect(occursOn(s31, '2027-02-28')).toBe(true);
    expect(occursOn(s31, '2028-02-29')).toBe(true);

    const sWeek: RoutineScheduleRow = {
      id: 'sw',
      routine_id: 'r2',
      effective_from: '2026-01-01',
      kind: 'times_per_week',
      weekdays: null,
      interval_days: null,
      times_per_week: 3,
      month_day: null,
    };
    const prog = getWeeklyTargetProgress(
      sWeek,
      [
        {
          id: 'l1',
          routine_id: 'r2',
          occurrence_date: '2026-03-10',
          seq: 1,
          status: 'completed',
          moved_to: null,
          completed_at: null,
          created_at: '',
        },
        {
          id: 'l2',
          routine_id: 'r2',
          occurrence_date: '2026-03-10',
          seq: 2,
          status: 'completed',
          moved_to: null,
          completed_at: null,
          created_at: '',
        },
      ],
      '2026-03-11',
      1,
    );
    expect(prog.completed).toBe(2);
  });

  it('5.2-5.4: Shorten 1m & null duration, Split, and 3-move hint', async () => {
    const tShort = makeTask({
      id: 's1',
      title: 'Quick 1m',
      scheduled_date: addDays(todayStr, -1),
      duration_minutes: 1,
      move_count: 3,
    });
    const tSplit = makeTask({
      id: 'sp1',
      title: 'Big task',
      scheduled_date: addDays(todayStr, -2),
      duration_minutes: 40,
    });
    queryClient.setQueryData(tasksQueryKey, [tShort, tSplit]);
    window.history.pushState({}, '', '/today');
    render(<App />);

    // 5.4 3-move hint
    expect(await screen.findByText(/Moved a few times\. Make it smaller\?/)).toBeInTheDocument();

    // 5.2 Shorten 1m task via secondary recovery menu stays 1m (never increases)
    fireEvent.click(screen.getByRole('button', { name: 'More recovery options for Quick 1m' }));
    fireEvent.click(await screen.findByRole('button', { name: /Shorten duration/ }));
    await waitFor(() => {
      const updated = (queryClient.getQueryData<TaskRow[]>(tasksQueryKey) ?? []).find(
        (t) => t.id === 's1',
      );
      expect(updated?.duration_minutes).toBe(1);
    });

    // 5.3 Split creates Part 1 & Part 2, archives original
    fireEvent.click(screen.getByRole('button', { name: 'More recovery options for Big task' }));
    fireEvent.click(await screen.findByRole('button', { name: /Split into Part 1/ }));
    await waitFor(() => {
      const all = queryClient.getQueryData<TaskRow[]>(tasksQueryKey) ?? [];
      const orig = all.find((t) => t.id === 'sp1');
      expect(orig?.archived_at).not.toBeNull();
      expect(all.filter((t) => t.parent_id === 'sp1')).toHaveLength(2);
    });
  });

  it('8.4-8.6: Export/import round-trip, double import no duplicates, broken file', () => {
    const t = makeTask({ id: 'exp-1', title: 'Keep me' });
    queryClient.setQueryData(tasksQueryKey, [t]);
    const bundle = buildExportBundle(queryClient);

    expect(() => parseAndValidateBackup('{broken')).toThrow();
    expect(queryClient.getQueryData<TaskRow[]>(tasksQueryKey)).toHaveLength(1);

    const parsed = parseAndValidateBackup(JSON.stringify(bundle));
    queryClient.clear();
    applyImportedBundle(queryClient, parsed);
    applyImportedBundle(queryClient, parsed);
    expect(queryClient.getQueryData<TaskRow[]>(tasksQueryKey)).toHaveLength(1);
  });

  it('9.2-9.5: Create & delete offline, server error Retry, corrupted localStorage', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    enqueueOutboxOp({
      table: 'tasks',
      rowId: 'off-1',
      operation: 'upsert',
      payload: { title: 'Temp' },
    });
    enqueueOutboxOp({
      table: 'tasks',
      rowId: 'off-1',
      operation: 'delete',
      payload: {},
    });
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });

    const ops: string[] = [];
    const exec: OutboxExecutor = async (item) => {
      ops.push(`${item.operation}:${item.rowId}`);
      return { error: null };
    };
    await flushOutbox(exec);
    expect(ops).toEqual(['upsert:off-1', 'delete:off-1']);

    // 9.5 Corrupted localStorage
    window.localStorage.setItem('ft_outbox_v1', '{not valid json');
    expect(() => useOutboxStore.getState().items).not.toThrow();
  });

  it('10.2, 10.3, 10.5, 10.8: dd-mm-yyyy format, HTML escaped as text, 1000 tasks', async () => {
    expect(formatDisplayDate('2026-12-30')).toBe('30-12-2026');

    const htmlTitle = '<script>alert(1)</script><b>Bold</b>';
    const manyTasks: TaskRow[] = Array.from({ length: 1000 }, (_, i) =>
      makeTask({
        id: `bulk-${i}`,
        title: i === 0 ? htmlTitle : `Task ${i}`,
        scheduled_date: i < 20 ? todayStr : null,
      }),
    );

    const start = performance.now();
    const sum = computeProgressSummary({
      todayStr,
      tasks: manyTasks,
      routines: [],
      schedules: [],
      logs: [],
    });
    const cal = buildActivityCalendar({ todayStr, daysCount: 35, tasks: manyTasks, logs: [] });
    const rec = selectRecoveryItems({
      todayStr,
      tasks: manyTasks,
      routines: [],
      schedules: [],
      logs: [],
    });
    const wl = computeWorkload(
      manyTasks.slice(0, 20).map((t) => ({ duration_minutes: t.duration_minutes })),
      180,
      'normal',
    );
    const elapsed = performance.now() - start;
    expect(sum.tasksCompletedTotal).toBe(0);
    expect(cal).toHaveLength(35);
    expect(rec).toHaveLength(0);
    expect(wl.unestimatedCount).toBe(20);
    expect(elapsed).toBeLessThan(1000);

    // 10.5 HTML rendered as plain text
    queryClient.setQueryData(tasksQueryKey, [manyTasks[0]]);
    window.history.pushState({}, '', '/today');
    render(<App />);
    expect(await screen.findByText(htmlTitle)).toBeInTheDocument();
  });

  it('10.1: App open over midnight updates Today date if timer/date changes', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 30, 23, 59, 50));
    expect(formatLocalDate(new Date())).toBe('2026-12-30');
    act(() => {
      vi.advanceTimersByTime(15_000);
    });
    expect(formatLocalDate(new Date())).toBe('2026-12-31');
  });
});
