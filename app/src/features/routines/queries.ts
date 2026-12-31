import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatLocalDate } from '../../domain/dates';
import type { RoutineScheduleRow } from '../../domain/routines';
import { hasSupabaseConfig } from '../../lib/env';
import { createUuid } from '../../lib/uuid';
import { useUiStore } from '../../store/uiStore';
import {
  createRoutineLogOffline,
  createRoutineOffline,
  deleteRoutineLogOffline,
  fetchRoutineLogs,
  fetchRoutines,
  fetchRoutineSchedules,
  updateRoutineOffline,
  upsertRoutineScheduleOffline,
  type RoutineFormInput,
  type RoutineLogRow,
  type RoutineRow,
} from './repository';

export const routinesQueryKey = ['routines'] as const;
export const routineSchedulesQueryKey = ['routine_schedules'] as const;
export const routineLogsQueryKey = ['routine_logs'] as const;

export function useRoutinesQuery() {
  return useQuery({
    queryKey: routinesQueryKey,
    queryFn: async () => (hasSupabaseConfig() ? fetchRoutines() : []),
  });
}

export function useRoutineSchedulesQuery() {
  return useQuery({
    queryKey: routineSchedulesQueryKey,
    queryFn: async () => (hasSupabaseConfig() ? fetchRoutineSchedules() : []),
  });
}

export function useRoutineLogsQuery() {
  return useQuery({
    queryKey: routineLogsQueryKey,
    queryFn: async () => (hasSupabaseConfig() ? fetchRoutineLogs() : []),
  });
}

export function useCreateRoutineMutation() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async (input: RoutineFormInput) => {
      const { routine, schedule } = createRoutineOffline(input);
      queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) => [...old, routine]);
      queryClient.setQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey, (old = []) => [
        ...old,
        schedule,
      ]);
      return { routine, schedule };
    },
    onSuccess: ({ routine }) => {
      showToast({ message: `Added routine "${routine.title}"` });
    },
  });
}

export function useUpdateRoutineWithScheduleMutation() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async ({
      routine,
      input,
    }: {
      routine: RoutineRow;
      input: RoutineFormInput;
    }) => {
      const patch: Partial<RoutineRow> = {
        title: input.title.trim(),
        notes: input.notes?.trim() ? input.notes.trim() : null,
        priority: input.priority,
        scheduled_time: input.scheduled_time || null,
        reminder_time: input.reminder_time || null,
        duration_minutes: input.duration_minutes ?? null,
        list_id: input.list_id || null,
      };
      updateRoutineOffline(routine.id, patch);

      queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) =>
        old.map((r) => (r.id === routine.id ? { ...r, ...patch } : r)),
      );

      const effectiveFrom = input.effective_from || formatLocalDate(new Date());
      const existingSchedules =
        queryClient.getQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey) ?? [];
      const matchingSched = existingSchedules.find(
        (s) => s.routine_id === routine.id && s.effective_from === effectiveFrom,
      );

      const nextSched: RoutineScheduleRow = {
        id: matchingSched?.id ?? createUuid(),
        routine_id: routine.id,
        effective_from: effectiveFrom,
        kind: input.kind,
        weekdays: input.kind === 'weekdays' || input.kind === 'weekly' ? input.weekdays : null,
        interval_days: input.kind === 'every_n_days' ? (input.interval_days ?? 2) : null,
        times_per_week: input.kind === 'times_per_week' ? (input.times_per_week ?? 3) : null,
        month_day: input.kind === 'monthly' ? (input.month_day ?? 1) : null,
      };

      upsertRoutineScheduleOffline(nextSched);
      queryClient.setQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey, (old = []) => {
        const filtered = old.filter(
          (s) => !(s.routine_id === routine.id && s.effective_from === effectiveFrom),
        );
        return [...filtered, nextSched];
      });
    },
    onSuccess: () => {
      showToast({ message: 'Updated routine' });
    },
  });
}

export function useRoutineActions() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  const logStatus = (
    routine: RoutineRow,
    occurrenceDate: string,
    status: RoutineLogRow['status'],
    label: string,
  ) => {
    const existingLogs = queryClient.getQueryData<RoutineLogRow[]>(routineLogsQueryKey) ?? [];
    const sameDayLogs = existingLogs.filter(
      (l) => l.routine_id === routine.id && l.occurrence_date === occurrenceDate,
    );
    const nextSeq =
      sameDayLogs.length > 0 ? Math.max(...sameDayLogs.map((l) => l.seq)) + 1 : 1;

    const created = createRoutineLogOffline({
      routineId: routine.id,
      occurrenceDate,
      seq: nextSeq,
      status,
    });

    queryClient.setQueryData<RoutineLogRow[]>(routineLogsQueryKey, (old = []) => [
      created,
      ...old,
    ]);

    showToast({
      message: `${label} "${routine.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        deleteRoutineLogOffline(created.id);
        queryClient.setQueryData<RoutineLogRow[]>(routineLogsQueryKey, (old = []) =>
          old.filter((l) => l.id !== created.id),
        );
      },
    });
  };

  const completeOccurrence = (routine: RoutineRow, dateStr: string) =>
    logStatus(routine, dateStr, 'completed', 'Completed');

  const partialOccurrence = (routine: RoutineRow, dateStr: string) =>
    logStatus(routine, dateStr, 'partial', 'Logged smaller');

  const skipOccurrence = (routine: RoutineRow, dateStr: string) =>
    logStatus(routine, dateStr, 'skipped', 'Skipped');

  const togglePause = (routine: RoutineRow) => {
    const nextPaused = routine.paused_at ? null : new Date().toISOString();
    updateRoutineOffline(routine.id, { paused_at: nextPaused });
    queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) =>
      old.map((r) => (r.id === routine.id ? { ...r, paused_at: nextPaused } : r)),
    );
    showToast({
      message: nextPaused ? `Paused "${routine.title}"` : `Resumed "${routine.title}"`,
    });
  };

  const deleteRoutine = (routine: RoutineRow) => {
    const now = new Date().toISOString();
    updateRoutineOffline(routine.id, { deleted_at: now });
    queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) =>
      old.filter((r) => r.id !== routine.id),
    );
    showToast({
      message: `Deleted "${routine.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        updateRoutineOffline(routine.id, { deleted_at: null });
        queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) => [
          { ...routine, deleted_at: null },
          ...old,
        ]);
      },
    });
  };

  return {
    completeOccurrence,
    partialOccurrence,
    skipOccurrence,
    togglePause,
    deleteRoutine,
  };
}
