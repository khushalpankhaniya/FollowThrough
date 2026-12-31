import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasSupabaseConfig } from '../../lib/env';
import { useUiStore } from '../../store/uiStore';
import {
  createTaskOffline,
  fetchTasks,
  updateTaskOffline,
  type TaskRow,
} from './repository';
import type { TaskFormValues } from './schema';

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

  return useMutation({
    mutationFn: async (values: TaskFormValues) => {
      await queryClient.cancelQueries({ queryKey: tasksQueryKey });
      const created = createTaskOffline(values);
      queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) => [created, ...old]);
      return created;
    },
  });
}

export function useUpdateTaskMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<TaskRow> }) => {
      await queryClient.cancelQueries({ queryKey: tasksQueryKey });
      const applied = updateTaskOffline(id, patch);
      queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) =>
        old.map((task) => (task.id === id ? { ...task, ...applied } : task)),
      );
    },
  });
}

export function useTaskActions() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  const applyPatchWithUndo = (
    task: TaskRow,
    patch: Partial<TaskRow>,
    undoPatch: Partial<TaskRow>,
    toastText: string,
  ) => {
    const applied = updateTaskOffline(task.id, patch);
    queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) =>
      old.map((item) => (item.id === task.id ? { ...item, ...applied } : item)),
    );

    showToast({
      message: toastText,
      actionLabel: 'Undo',
      onAction: () => {
        const reverted = updateTaskOffline(task.id, undoPatch);
        queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) =>
          old.map((item) => (item.id === task.id ? { ...item, ...reverted } : item)),
        );
      },
    });
  };

  const toggleComplete = (task: TaskRow) => {
    const nextDone = task.status !== 'completed';
    applyPatchWithUndo(
      task,
      {
        status: nextDone ? 'completed' : 'open',
        completed_at: nextDone ? new Date().toISOString() : null,
      },
      {
        status: task.status,
        completed_at: task.completed_at,
      },
      nextDone ? `Completed "${task.title}"` : `Reopened "${task.title}"`,
    );
  };

  const skipTask = (task: TaskRow) => {
    applyPatchWithUndo(
      task,
      { status: 'skipped', completed_at: null },
      { status: task.status, completed_at: task.completed_at },
      `Skipped "${task.title}"`,
    );
  };

  const archiveTask = (task: TaskRow) => {
    applyPatchWithUndo(
      task,
      { archived_at: new Date().toISOString() },
      { archived_at: task.archived_at },
      `Archived "${task.title}"`,
    );
  };

  const restoreTask = (task: TaskRow) => {
    applyPatchWithUndo(
      task,
      { archived_at: null, status: task.status === 'skipped' ? 'open' : task.status },
      { archived_at: task.archived_at, status: task.status },
      `Restored "${task.title}"`,
    );
  };

  const deleteTask = (task: TaskRow) => {
    applyPatchWithUndo(
      task,
      { deleted_at: new Date().toISOString() },
      { deleted_at: null },
      `Deleted "${task.title}"`,
    );
  };

  const moveTask = (task: TaskRow, patch: { scheduled_date?: string | null; list_id?: string | null }) => {
    const nextPatch: Partial<TaskRow> = { ...patch };
    if (patch.scheduled_date === null) {
      nextPatch.scheduled_time = null;
    }
    const isRescheduled =
      patch.scheduled_date !== undefined &&
      task.scheduled_date !== null &&
      patch.scheduled_date !== task.scheduled_date;
    if (isRescheduled) {
      nextPatch.move_count = (task.move_count ?? 0) + 1;
    }
    const applied = updateTaskOffline(task.id, nextPatch);
    queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) =>
      old.map((item) => (item.id === task.id ? { ...item, ...applied } : item)),
    );
  };

  const splitTask = (task: TaskRow, todayStr: string, tomorrowStr: string) => {
    const halfDuration = task.duration_minutes
      ? String(Math.max(5, Math.floor(task.duration_minutes / 2)))
      : '';
    // Archive the original task and link two smaller tasks via parent_id
    const archivedPatch = updateTaskOffline(task.id, {
      archived_at: new Date().toISOString(),
    });
    const part1 = createTaskOffline({
      title: `${task.title} (Part 1)`,
      priority: task.priority,
      scheduled_date: todayStr,
      duration_minutes: halfDuration,
      list_id: task.list_id ?? '',
      parent_id: task.id,
    });
    const part2 = createTaskOffline({
      title: `${task.title} (Part 2)`,
      priority: task.priority,
      scheduled_date: tomorrowStr,
      duration_minutes: halfDuration,
      list_id: task.list_id ?? '',
      parent_id: task.id,
    });

    queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) => [
      part2,
      part1,
      ...old.map((item) => (item.id === task.id ? { ...item, ...archivedPatch } : item)),
    ]);

    showToast({ message: `Split "${task.title}" into 2 smaller tasks` });
  };

  return {
    toggleComplete,
    skipTask,
    archiveTask,
    restoreTask,
    deleteTask,
    moveTask,
    splitTask,
  };
}
