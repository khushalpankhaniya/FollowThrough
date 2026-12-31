import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasSupabaseConfig } from '../../lib/env';
import { useUiStore } from '../../store/uiStore';
import {
  fetchWeeklyReviews,
  saveWeeklyReviewOffline,
  type WeeklyReviewRow,
} from './repository';

export const weeklyReviewsQueryKey = ['weekly_reviews'] as const;

export function useWeeklyReviewsQuery() {
  return useQuery({
    queryKey: weeklyReviewsQueryKey,
    queryFn: async () => {
      if (!hasSupabaseConfig()) return [];
      return fetchWeeklyReviews();
    },
  });
}

export function useSaveWeeklyReviewMutation() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  return useMutation({
    mutationFn: async ({ weekStart, note }: { weekStart: string; note: string }) => {
      await queryClient.cancelQueries({ queryKey: weeklyReviewsQueryKey });
      const saved = saveWeeklyReviewOffline(weekStart, note);
      queryClient.setQueryData<WeeklyReviewRow[]>(weeklyReviewsQueryKey, (old = []) => {
        const exists = old.some((r) => r.week_start === weekStart);
        return exists
          ? old.map((r) => (r.week_start === weekStart ? saved : r))
          : [saved, ...old];
      });
      showToast({ message: 'Saved weekly reflection' });
      return saved;
    },
  });
}
