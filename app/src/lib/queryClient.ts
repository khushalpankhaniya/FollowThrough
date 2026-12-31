import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      gcTime: 1000 * 60 * 60 * 24 * 7,
      retry: 1,
      refetchOnReconnect: true,
    },
  },
});

const CACHE_KEY = 'ft_query_cache_v1';

export async function hydrateQueryCache(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const entries = JSON.parse(raw) as Array<{ queryKey: unknown[]; data: unknown }>;
    if (!Array.isArray(entries)) return;
    for (const entry of entries) {
      if (Array.isArray(entry.queryKey) && entry.data !== undefined) {
        // Mark hydrated cache stale (updatedAt: 0) so fresh data is fetched from Supabase immediately when online
        queryClient.setQueryData(entry.queryKey, entry.data, { updatedAt: 0 });
      }
    }
  } catch {
    // Ignore corrupted cache
  }
}

export async function persistQueryCache(): Promise<void> {
  try {
    const queries = queryClient.getQueryCache().getAll();
    const serializable = queries
      .filter((q) => q.state.data !== undefined)
      .map((q) => ({ queryKey: q.queryKey, data: q.state.data }));
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage errors
  }
}
