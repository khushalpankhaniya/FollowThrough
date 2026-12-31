import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatLocalDate } from '../../domain/dates';
import type { RoutineLogRow, RoutineScheduleRow } from '../../domain/routines';
import { hasSupabaseConfig } from '../../lib/env';
import { useUiStore } from '../../store/uiStore';
import {
  buildScheduleRow,
  createRoutineOffline,
  deleteRoutineLogOffline,
  fetchRoutineLogs,
  fetchRoutines,
  fetchRoutineSchedules,
  logRoutineOccurrenceOffline,
  updateRoutineOffline,
  upsertScheduleVersionOffline,
  type RoutineRow,
} from './repository';
import type { RoutineFormValues } from './schema';

export const routinesQueryKey = ['routines'] as const;
export const routineSchedulesQueryKey = ['routine_schedules'] as const;
export const routineLogsQueryKey = ['routine_logs'] as const;

export function useRoutinesQuery() {
  return useQuery({
    queryKey: routinesQueryKey,
    queryFn: async () => {
      if (!hasSupabaseConfig()) return [];
      return fetchRoutines();
    },
  });
}

export function useRoutineSchedulesQuery() {
  return useQuery({
    queryKey: routineSchedulesQueryKey,
    queryFn: async () => {
      if (!hasSupabaseConfig()) return [];
      return fetchRoutineSchedules();
    },
  });
}

export function useRoutineLogsQuery() {
  return useQuery({
    queryKey: routineLogsQueryKey,
    queryFn: async () => {
      if (!hasSupabaseConfig()) return [];
      return fetchRoutineLogs();
    },
  });
}

export function useCreateRoutineMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (values: RoutineFormValues) => {
      await queryClient.cancelQueries({ queryKey: routinesQueryKey });
      await queryClient.cancelQueries({ queryKey: routineSchedulesQueryKey });
      const { routine, schedule } = createRoutineOffline(values);
      queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) => [routine, ...old]);
      queryClient.setQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey, (old = []) => [
        ...old,
        schedule,
      ]);
      return { routine, schedule };
    },
  });
}

export function useUpdateRoutineWithScheduleMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      routine,
      values,
    }: {
      routine: RoutineRow;
      values: RoutineFormValues;
    }) => {
      await queryClient.cancelQueries({ queryKey: routinesQueryKey });
      await queryClient.cancelQueries({ queryKey: routineSchedulesQueryKey });

      const duration =
        !values.duration_minutes || values.duration_minutes.trim() === ''
          ? null
          : Number(values.duration_minutes);

      const applied = updateRoutineOffline(routine.id, {
        title: values.title.trim(),
        notes: values.notes?.trim() ? values.notes.trim() : null,
        priority: values.priority,
        scheduled_time: values.scheduled_time ? values.scheduled_time : null,
        duration_minutes: duration,
        list_id: values.list_id ? values.list_id : null,
      });

      queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) =>
        old.map((r) => (r.id === routine.id ? { ...r, ...applied } : r)),
      );

      // Schedule edits apply from today; past schedule versions are preserved.
      const today = formatLocalDate(new Date());
      const existingSchedules =
        queryClient.getQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey) ?? [];
      const todayExisting = existingSchedules.find(
        (s) => s.routine_id === routine.id && s.effective_from === today,
      );

      const newVersion = buildScheduleRow(routine.id, values, today, todayExisting?.id);
      upsertScheduleVersionOffline(newVersion);

      queryClient.setQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey, (old = []) => {
        if (todayExisting) {
          return old.map((s) => (s.id === todayExisting.id ? newVersion : s));
        }
        return [...old, newVersion];
      });
    },
  });
}

export function useRoutineActions() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  const togglePause = (routine: RoutineRow) => {
    const isPaused = Boolean(routine.paused_at);
    const nextPausedAt = isPaused ? null : new Date().toISOString();
    const applied = updateRoutineOffline(routine.id, { paused_at: nextPausedAt });

    queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) =>
      old.map((r) => (r.id === routine.id ? { ...r, ...applied } : r)),
    );

    showToast({
      message: isPaused ? `Resumed "${routine.title}"` : `Paused "${routine.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        const reverted = updateRoutineOffline(routine.id, { paused_at: routine.paused_at });
        queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) =>
          old.map((r) => (r.id === routine.id ? { ...r, ...reverted } : r)),
        );
      },
    });
  };

  const skipOccurrence = (routine: RoutineRow, dateStr: string) => {
    const logs = queryClient.getQueryData<RoutineLogRow[]>(routineLogsQueryKey) ?? [];
    const sameDayLogs = logs.filter(
      (l) => l.routine_id === routine.id && l.occurrence_date === dateStr,
    );
    const nextSeq = sameDayLogs.reduce((max, l) => Math.max(max, l.seq), 0) + 1;

    const created = logRoutineOccurrenceOffline({
      routineId: routine.id,
      occurrenceDate: dateStr,
      seq: nextSeq,
      status: 'skipped',
    });

    queryClient.setQueryData<RoutineLogRow[]>(routineLogsQueryKey, (old = []) => [created, ...old]);

    showToast({
      message: `Skipped "${routine.title}" for ${dateStr}`,
      actionLabel: 'Undo',
      onAction: () => {
        deleteRoutineLogOffline(created.id);
        queryClient.setQueryData<RoutineLogRow[]>(routineLogsQueryKey, (old = []) =>
          old.filter((l) => l.id !== created.id),
        );
      },
    });
  };

  const completeOccurrence = (routine: RoutineRow, dateStr: string) => {
    const logs = queryClient.getQueryData<RoutineLogRow[]>(routineLogsQueryKey) ?? [];
    const sameDayLogs = logs.filter(
      (l) => l.routine_id === routine.id && l.occurrence_date === dateStr,
    );
    const nextSeq = sameDayLogs.reduce((max, l) => Math.max(max, l.seq), 0) + 1;

    const created = logRoutineOccurrenceOffline({
      routineId: routine.id,
      occurrenceDate: dateStr,
      seq: nextSeq,
      status: 'completed',
    });

    queryClient.setQueryData<RoutineLogRow[]>(routineLogsQueryKey, (old = []) => [created, ...old]);

    showToast({
      message: `Completed "${routine.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        deleteRoutineLogOffline(created.id);
        queryClient.setQueryData<RoutineLogRow[]>(routineLogsQueryKey, (old = []) =>
          old.filter((l) => l.id !== created.id),
        );
      },
    });
  };

  const partialOccurrence = (routine: RoutineRow, dateStr: string) => {
    const logs = queryClient.getQueryData<RoutineLogRow[]>(routineLogsQueryKey) ?? [];
    const sameDayLogs = logs.filter(
      (l) => l.routine_id === routine.id && l.occurrence_date === dateStr,
    );
    const nextSeq = sameDayLogs.reduce((max, l) => Math.max(max, l.seq), 0) + 1;

    const created = logRoutineOccurrenceOffline({
      routineId: routine.id,
      occurrenceDate: dateStr,
      seq: nextSeq,
      status: 'partial',
    });

    queryClient.setQueryData<RoutineLogRow[]>(routineLogsQueryKey, (old = []) => [created, ...old]);

    showToast({
      message: `Logged smaller version of "${routine.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        deleteRoutineLogOffline(created.id);
        queryClient.setQueryData<RoutineLogRow[]>(routineLogsQueryKey, (old = []) =>
          old.filter((l) => l.id !== created.id),
        );
      },
    });
  };

  const deleteRoutine = (routine: RoutineRow) => {
    const applied = updateRoutineOffline(routine.id, { deleted_at: new Date().toISOString() });
    queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) =>
      old.map((r) => (r.id === routine.id ? { ...r, ...applied } : r)),
    );

    showToast({
      message: `Deleted "${routine.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        const reverted = updateRoutineOffline(routine.id, { deleted_at: null });
        queryClient.setQueryData<RoutineRow[]>(routinesQueryKey, (old = []) =>
          old.map((r) => (r.id === routine.id ? { ...r, ...reverted } : r)),
        );
      },
    });
  };

  return {
    togglePause,
    skipOccurrence,
    completeOccurrence,
    partialOccurrence,
    deleteRoutine,
  };
}
