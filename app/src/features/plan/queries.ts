import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasSupabaseConfig } from '../../lib/env';
import { useUiStore } from '../../store/uiStore';
import {
  deleteDailyFocusOffline,
  fetchDailyFocus,
  fetchDailyPlans,
  fetchProfile,
  SINGLE_PROFILE_ID,
  upsertDailyFocusOffline,
  upsertDailyPlanOffline,
  upsertProfileOffline,
  type DailyFocusRow,
  type DailyPlanRow,
  type ProfileRow,
} from './repository';

export const profileQueryKey = ['profile'] as const;
export const dailyPlansQueryKey = ['daily_plans'] as const;
export const dailyFocusQueryKey = ['daily_focus'] as const;

export function useProfileQuery() {
  return useQuery({
    queryKey: profileQueryKey,
    queryFn: async () => (hasSupabaseConfig() ? fetchProfile() : null),
  });
}

export function useDailyPlansQuery() {
  return useQuery({
    queryKey: dailyPlansQueryKey,
    queryFn: async () => (hasSupabaseConfig() ? fetchDailyPlans() : []),
  });
}

export function useDailyFocusQuery() {
  return useQuery({
    queryKey: dailyFocusQueryKey,
    queryFn: async () => (hasSupabaseConfig() ? fetchDailyFocus() : []),
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (patch: Partial<ProfileRow>) => {
      upsertProfileOffline(patch);
      queryClient.setQueryData<ProfileRow | null>(profileQueryKey, (old) => ({
        id: SINGLE_PROFILE_ID,
        timezone: old?.timezone ?? 'UTC',
        day_capacity_minutes: old?.day_capacity_minutes ?? 180,
        week_starts_on: old?.week_starts_on ?? 1,
        theme: old?.theme ?? 'system',
        quiet_start: old?.quiet_start ?? '22:00',
        quiet_end: old?.quiet_end ?? '07:00',
        daily_plan_time: old?.daily_plan_time ?? null,
        weekly_review_time: old?.weekly_review_time ?? null,
        weekly_review_day: old?.weekly_review_day ?? 0,
        updated_at: new Date().toISOString(),
        ...patch,
      }));
    },
  });
}

export function useDismissRecoveryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (planDate: string) => {
      const existing = (queryClient.getQueryData<DailyPlanRow[]>(dailyPlansQueryKey) ?? []).find(
        (p) => p.plan_date === planDate,
      );
      const next: DailyPlanRow = {
        plan_date: planDate,
        day_mode: existing?.day_mode ?? 'normal',
        capacity_minutes: existing?.capacity_minutes ?? null,
        recovery_dismissed: true,
        note: existing?.note ?? '',
      };
      upsertDailyPlanOffline(next);
      queryClient.setQueryData<DailyPlanRow[]>(dailyPlansQueryKey, (old = []) => {
        const filtered = old.filter((p) => p.plan_date !== planDate);
        return [next, ...filtered];
      });
    },
  });
}

export function useFocusActions() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  const pinToFocus = (params: {
    planDate: string;
    taskId?: string;
    routineId?: string;
    title: string;
  }) => {
    const existing = (queryClient.getQueryData<DailyFocusRow[]>(dailyFocusQueryKey) ?? []).filter(
      (f) => f.plan_date === params.planDate,
    );

    const already = existing.find(
      (f) =>
        (params.taskId && f.task_id === params.taskId) ||
        (params.routineId && f.routine_id === params.routineId),
    );
    if (already) {
      showToast({ message: `"${params.title}" is already in Focus` });
      return;
    }

    const usedPositions = new Set(existing.map((f) => f.position));
    const freePosition = [1, 2, 3].find((pos) => !usedPositions.has(pos));
    if (!freePosition) {
      showToast({ message: 'Focus can have up to 3 items. Unpin one first.' });
      return;
    }

    const row: DailyFocusRow = {
      plan_date: params.planDate,
      position: freePosition,
      task_id: params.taskId ?? null,
      routine_id: params.routineId ?? null,
    };
    upsertDailyFocusOffline(row);
    queryClient.setQueryData<DailyFocusRow[]>(dailyFocusQueryKey, (old = []) => [...old, row]);
    showToast({ message: `Pinned "${params.title}" to Focus` });
  };

  const unpinFromFocus = (planDate: string, position: number) => {
    deleteDailyFocusOffline(planDate, position);
    queryClient.setQueryData<DailyFocusRow[]>(dailyFocusQueryKey, (old = []) =>
      old.filter((f) => !(f.plan_date === planDate && f.position === position)),
    );
  };

  return { pinToFocus, unpinFromFocus };
}
