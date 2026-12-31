import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DayMode } from '../../domain/workload';
import { hasSupabaseConfig } from '../../lib/env';
import { useUiStore } from '../../store/uiStore';
import { enqueueOutboxOp } from '../../lib/outbox';
import {
  DEFAULT_PROFILE,
  fetchDailyFocus,
  fetchDailyPlans,
  fetchProfile,
  pinFocusOffline,
  setDayModeOffline,
  unpinFocusOffline,
  upsertDailyPlanOffline,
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
    queryFn: async () => {
      if (!hasSupabaseConfig()) return DEFAULT_PROFILE;
      return fetchProfile();
    },
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      patch: Partial<
        Pick<ProfileRow, 'day_capacity_minutes' | 'week_starts_on' | 'quiet_start' | 'quiet_end'>
      >,
    ) => {
      await queryClient.cancelQueries({ queryKey: profileQueryKey });
      const current = queryClient.getQueryData<ProfileRow>(profileQueryKey) ?? DEFAULT_PROFILE;
      const next: ProfileRow = {
        ...current,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      enqueueOutboxOp({
        table: 'profiles',
        rowId: next.id,
        operation: 'upsert',
        payload: next,
      });
      queryClient.setQueryData<ProfileRow>(profileQueryKey, next);
      return next;
    },
  });
}

export function useDailyPlansQuery() {
  return useQuery({
    queryKey: dailyPlansQueryKey,
    queryFn: async () => {
      if (!hasSupabaseConfig()) return [];
      return fetchDailyPlans();
    },
  });
}

export function useDailyFocusQuery() {
  return useQuery({
    queryKey: dailyFocusQueryKey,
    queryFn: async () => {
      if (!hasSupabaseConfig()) return [];
      return fetchDailyFocus();
    },
  });
}

export function useSetDayModeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ planDate, dayMode }: { planDate: string; dayMode: DayMode }) => {
      await queryClient.cancelQueries({ queryKey: dailyPlansQueryKey });
      const existingList = queryClient.getQueryData<DailyPlanRow[]>(dailyPlansQueryKey) ?? [];
      const existing = existingList.find((p) => p.plan_date === planDate);
      const next = setDayModeOffline(planDate, dayMode, existing);

      queryClient.setQueryData<DailyPlanRow[]>(dailyPlansQueryKey, (old = []) => {
        const has = old.some((p) => p.plan_date === planDate);
        return has ? old.map((p) => (p.plan_date === planDate ? next : p)) : [...old, next];
      });
      return next;
    },
  });
}

export function useDismissRecoveryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (planDate: string) => {
      await queryClient.cancelQueries({ queryKey: dailyPlansQueryKey });
      const existingList = queryClient.getQueryData<DailyPlanRow[]>(dailyPlansQueryKey) ?? [];
      const existing = existingList.find((p) => p.plan_date === planDate);
      const next: DailyPlanRow = {
        plan_date: planDate,
        day_mode: existing?.day_mode ?? 'normal',
        capacity_minutes: existing?.capacity_minutes ?? null,
        recovery_dismissed: true,
        note: existing?.note ?? '',
      };
      upsertDailyPlanOffline(next);

      queryClient.setQueryData<DailyPlanRow[]>(dailyPlansQueryKey, (old = []) => {
        const has = old.some((p) => p.plan_date === planDate);
        return has ? old.map((p) => (p.plan_date === planDate ? next : p)) : [...old, next];
      });
      return next;
    },
  });
}

export function useSaveDayNoteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ planDate, note }: { planDate: string; note: string }) => {
      await queryClient.cancelQueries({ queryKey: dailyPlansQueryKey });
      const existingList = queryClient.getQueryData<DailyPlanRow[]>(dailyPlansQueryKey) ?? [];
      const existing = existingList.find((p) => p.plan_date === planDate);
      const next: DailyPlanRow = {
        plan_date: planDate,
        day_mode: existing?.day_mode ?? 'normal',
        capacity_minutes: existing?.capacity_minutes ?? null,
        recovery_dismissed: existing?.recovery_dismissed ?? false,
        note: note.trim(),
      };
      upsertDailyPlanOffline(next);

      queryClient.setQueryData<DailyPlanRow[]>(dailyPlansQueryKey, (old = []) => {
        const has = old.some((p) => p.plan_date === planDate);
        return has ? old.map((p) => (p.plan_date === planDate ? next : p)) : [...old, next];
      });
      return next;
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
    const existing = queryClient.getQueryData<DailyFocusRow[]>(dailyFocusQueryKey) ?? [];
    const todayFocus = existing.filter((f) => f.plan_date === params.planDate);

    const alreadyPinned = todayFocus.some(
      (f) =>
        (params.taskId && f.task_id === params.taskId) ||
        (params.routineId && f.routine_id === params.routineId),
    );
    if (alreadyPinned) {
      showToast({ message: `"${params.title}" is already in Focus` });
      return;
    }

    if (todayFocus.length >= 3) {
      showToast({ message: 'Focus holds up to 3 items. Unpin one first.' });
      return;
    }

    const usedPositions = new Set(todayFocus.map((f) => f.position));
    const nextPosition = [1, 2, 3].find((p) => !usedPositions.has(p)) ?? 1;

    const newRow: DailyFocusRow = {
      plan_date: params.planDate,
      position: nextPosition,
      task_id: params.taskId ?? null,
      routine_id: params.routineId ?? null,
    };

    pinFocusOffline(newRow);
    queryClient.setQueryData<DailyFocusRow[]>(dailyFocusQueryKey, [...existing, newRow]);
    showToast({ message: `Pinned "${params.title}" to Focus` });
  };

  const unpinFromFocus = (planDate: string, position: number) => {
    unpinFocusOffline(planDate, position);
    queryClient.setQueryData<DailyFocusRow[]>(dailyFocusQueryKey, (old = []) =>
      old.filter((f) => !(f.plan_date === planDate && f.position === position)),
    );
  };

  return { pinToFocus, unpinFromFocus };
}
