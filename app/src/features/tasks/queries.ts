import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasSupabaseConfig } from '../../lib/env';
import { createUuid } from '../../lib/uuid';
import { useUiStore } from '../../store/uiStore';
import {
  createTaskOffline,
  fetchTasks,
  hardDeleteTaskOffline,
  updateTaskOffline,
  upsertTaskOffline,
  type TaskRow,
} from './repository';

export const tasksQueryKey = ['tasks'] as const;

export function useTasksQuery() {
  return useQuery({
    queryKey: tasksQueryKey,
    queryFn: async () => {
      if (!hasSupabaseConfig()) return [];
      return fetchTasks();
    },
  });
}

export function useCreateTaskMutation() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async (input: Parameters<typeof createTaskOffline>[0]) => {
      await queryClient.cancelQueries({ queryKey: tasksQueryKey });
      const created = createTaskOffline(input);
      queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) => [created, ...old]);
      return created;
    },
    onSuccess: (created) => {
      showToast({ message: `Added "${created.title}"` });
    },
  });
}

export function useUpdateTaskMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<TaskRow> }) => {
      updateTaskOffline(id, patch);
      queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) =>
        old.map((t) =>
          t.id === id ? { ...t, ...patch, updated_at: new Date().toISOString() } : t,
        ),
      );
    },
  });
}

export function useTaskActions() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);
  const updateTask = useUpdateTaskMutation();

  const toggleComplete = (task: TaskRow) => {
    const prevStatus = task.status;
    const prevCompletedAt = task.completed_at;
    const nextStatus = prevStatus === 'completed' ? 'open' : 'completed';
    const nextCompletedAt = nextStatus === 'completed' ? new Date().toISOString() : null;

    void updateTask.mutateAsync({
      id: task.id,
      patch: { status: nextStatus, completed_at: nextCompletedAt },
    });

    showToast({
      message: nextStatus === 'completed' ? `Completed "${task.title}"` : `Reopened "${task.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        void updateTask.mutateAsync({
          id: task.id,
          patch: { status: prevStatus, completed_at: prevCompletedAt },
        });
      },
    });
  };

  const moveTask = (
    task: TaskRow,
    patch: { scheduled_date?: string | null; list_id?: string | null; scheduled_time?: string | null },
  ) => {
    const prevDate = task.scheduled_date;
    const prevTime = task.scheduled_time;
    const prevListId = task.list_id;
    const prevMoveCount = task.move_count ?? 0;

    const isDateMove =
      patch.scheduled_date !== undefined && patch.scheduled_date !== prevDate;
    const nextMoveCount = isDateMove ? prevMoveCount + 1 : prevMoveCount;

    void updateTask.mutateAsync({
      id: task.id,
      patch: {
        ...patch,
        scheduled_time:
          patch.scheduled_date === null ? null : (patch.scheduled_time ?? task.scheduled_time),
        move_count: nextMoveCount,
      },
    });

    showToast({
      message: `Updated "${task.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        void updateTask.mutateAsync({
          id: task.id,
          patch: {
            scheduled_date: prevDate,
            scheduled_time: prevTime,
            list_id: prevListId,
            move_count: prevMoveCount,
          },
        });
      },
    });
  };

  const skipTask = (task: TaskRow) => {
    const prevStatus = task.status;
    void updateTask.mutateAsync({ id: task.id, patch: { status: 'skipped' } });
    showToast({
      message: `Skipped "${task.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        void updateTask.mutateAsync({ id: task.id, patch: { status: prevStatus } });
      },
    });
  };

  const archiveTask = (task: TaskRow) => {
    const prevArchived = task.archived_at;
    void updateTask.mutateAsync({
      id: task.id,
      patch: { archived_at: new Date().toISOString() },
    });
    showToast({
      message: `Archived "${task.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        void updateTask.mutateAsync({ id: task.id, patch: { archived_at: prevArchived } });
      },
    });
  };

  const restoreTask = (task: TaskRow) => {
    void updateTask.mutateAsync({
      id: task.id,
      patch: { archived_at: null, status: task.status === 'skipped' ? 'open' : task.status },
    });
    showToast({ message: `Restored "${task.title}"` });
  };

  const deleteTask = (task: TaskRow, permanent = false) => {
    if (permanent) {
      hardDeleteTaskOffline(task.id);
      queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) =>
        old.filter((t) => t.id !== task.id),
      );
      showToast({ message: `Deleted "${task.title}"` });
      return;
    }

    const prevDeleted = task.deleted_at;
    updateTaskOffline(task.id, { deleted_at: new Date().toISOString() });
    queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) =>
      old.filter((t) => t.id !== task.id),
    );
    showToast({
      message: `Deleted "${task.title}"`,
      actionLabel: 'Undo',
      onAction: () => {
        updateTaskOffline(task.id, { deleted_at: prevDeleted });
        queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) => [
          { ...task, deleted_at: prevDeleted },
          ...old,
        ]);
      },
    });
  };

  const splitTask = (task: TaskRow, part1Date: string, part2Date: string) => {
    const now = new Date().toISOString();
    const halfDuration = task.duration_minutes ? Math.max(1, Math.floor(task.duration_minutes / 2)) : null;

    const part1: TaskRow = {
      ...task,
      id: createUuid(),
      title: `${task.title} (Part 1)`,
      scheduled_date: part1Date,
      scheduled_time: null,
      duration_minutes: halfDuration,
      parent_id: task.id,
      move_count: 0,
      created_at: now,
      updated_at: now,
    };
    const part2: TaskRow = {
      ...task,
      id: createUuid(),
      title: `${task.title} (Part 2)`,
      scheduled_date: part2Date,
      scheduled_time: null,
      duration_minutes: halfDuration,
      parent_id: task.id,
      move_count: 0,
      created_at: now,
      updated_at: now,
    };

    upsertTaskOffline(part1);
    upsertTaskOffline(part2);
    updateTaskOffline(task.id, { archived_at: now });

    queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) => [
      part1,
      part2,
      ...old.map((t) => (t.id === task.id ? { ...t, archived_at: now } : t)),
    ]);

    showToast({
      message: `Split "${task.title}" into Part 1 & Part 2`,
      actionLabel: 'Undo',
      onAction: () => {
        hardDeleteTaskOffline(part1.id);
        hardDeleteTaskOffline(part2.id);
        updateTaskOffline(task.id, { archived_at: task.archived_at });
        queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) =>
          old
            .filter((t) => t.id !== part1.id && t.id !== part2.id)
            .map((t) => (t.id === task.id ? { ...t, archived_at: task.archived_at } : t)),
        );
      },
    });
  };

  return {
    toggleComplete,
    moveTask,
    skipTask,
    archiveTask,
    restoreTask,
    deleteTask,
    splitTask,
  };
}
