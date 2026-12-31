import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasSupabaseConfig } from '../../lib/env';
import { tasksQueryKey } from '../tasks/queries';
import type { TaskRow } from '../tasks/repository';
import {
  createListOffline,
  deleteListOffline,
  fetchLists,
  renameListOffline,
  updateListColorOffline,
  type ListRow,
} from './repository';

export const listsQueryKey = ['lists'] as const;

export function useListsQuery() {
  return useQuery({
    queryKey: listsQueryKey,
    queryFn: async () => {
      if (!hasSupabaseConfig()) return [];
      return fetchLists();
    },
  });
}

export function useCreateListMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: string | { name: string; color?: string | null }) => {
      const name = typeof input === 'string' ? input : input.name;
      const color = typeof input === 'string' ? null : (input.color ?? null);
      await queryClient.cancelQueries({ queryKey: listsQueryKey });
      const existing = queryClient.getQueryData<ListRow[]>(listsQueryKey) ?? [];
      const created = createListOffline(name, existing.length, color);
      queryClient.setQueryData<ListRow[]>(listsQueryKey, [...existing, created]);
      return created;
    },
  });
}

export function useUpdateListColorMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, color }: { id: string; color: string | null }) => {
      updateListColorOffline(id, color);
      queryClient.setQueryData<ListRow[]>(listsQueryKey, (old = []) =>
        old.map((list) => (list.id === id ? { ...list, color: color || null } : list)),
      );
    },
  });
}

export function useRenameListMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      renameListOffline(id, name);
      queryClient.setQueryData<ListRow[]>(listsQueryKey, (old = []) =>
        old.map((list) => (list.id === id ? { ...list, name: name.trim() } : list)),
      );
    },
  });
}

export function useDeleteListMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      deleteListOffline(id);
      queryClient.setQueryData<ListRow[]>(listsQueryKey, (old = []) =>
        old.filter((list) => list.id !== id),
      );
      // Tasks remain without a list when their list is deleted.
      queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) =>
        old.map((task) => (task.list_id === id ? { ...task, list_id: null } : task)),
      );
    },
  });
}
