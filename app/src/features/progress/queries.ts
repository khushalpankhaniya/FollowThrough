import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasSupabaseConfig } from '../../lib/env';
import { useUiStore } from '../../store/uiStore';
import {
  fetchWeeklyReviews,
  upsertWeeklyReviewOffline,
  type WeeklyReviewRow,
} from './repository';

export const weeklyReviewsQueryKey = ['weekly_reviews'] as const;

export function useWeeklyReviewsQuery() {
  return useQuery({
    queryKey: weeklyReviewsQueryKey,
    queryFn: async () => (hasSupabaseConfig() ? fetchWeeklyReviews() : []),
  });
}

export function useSaveWeeklyReviewMutation() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async ({ weekStart, note }: { weekStart: string; note: string }) => {
      const row: WeeklyReviewRow = {
        week_start: weekStart,
        note: note.trim(),
        updated_at: new Date().toISOString(),
      };
      upsertWeeklyReviewOffline(row);
      queryClient.setQueryData<WeeklyReviewRow[]>(weeklyReviewsQueryKey, (old = []) => {
        const filtered = old.filter((r) => r.week_start !== weekStart);
        return [row, ...filtered];
      });
      return row;
    },
    onSuccess: () => {
      showToast({ message: 'Saved weekly reflection' });
    },
  });
}
