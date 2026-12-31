import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { useOutboxStore, type OutboxItem, type OutboxOperation } from '../store/outboxStore';
import type { OutboxTableName } from '../types/database';
import { hasSupabaseConfig } from './env';
import { getSupabaseClient } from './supabase';
import { createUuid } from './uuid';

export type OutboxExecutor = (item: OutboxItem) => Promise<{ error: { message: string } | null }>;

const defaultExecutor: OutboxExecutor = async (item) => {
  if (!hasSupabaseConfig()) {
    return { error: { message: 'Supabase not configured' } };
  }
  const supabase = getSupabaseClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = supabase.from(item.table) as any;

  if (item.operation === 'upsert') {
    const res = await table.upsert(item.payload);
    return { error: res.error };
  }
  if (item.operation === 'update') {
    if (item.table === 'daily_plans') {
      const res = await table.update(item.payload).eq('plan_date', item.rowId);
      return { error: res.error };
    }
    if (item.table === 'weekly_reviews') {
      const res = await table.update(item.payload).eq('week_start', item.rowId);
      return { error: res.error };
    }
    const res = await table.update(item.payload).eq('id', item.rowId);
    return { error: res.error };
  }
  if (item.table === 'daily_focus') {
    const res = await table
      .delete()
      .eq('plan_date', item.payload.plan_date)
      .eq('position', item.payload.position);
    return { error: res.error };
  }
  const res = await table.delete().eq('id', item.rowId);
  return { error: res.error };
};

let retryTimer: ReturnType<typeof setTimeout> | null = null;
let currentlyOnline = true;

function scheduleRetry(attempts: number, executor: OutboxExecutor) {
  if (retryTimer) clearTimeout(retryTimer);
  const delayMs = Math.min(30000, 1000 * 2 ** Math.min(attempts, 5));
  retryTimer = setTimeout(() => {
    void flushOutbox(executor);
  }, delayMs);
}

export function enqueueOutboxOp(params: {
  table: OutboxTableName;
  rowId?: string;
  operation: OutboxOperation;
  payload: Record<string, unknown>;
  executor?: OutboxExecutor;
}): OutboxItem {
  const item: OutboxItem = {
    opId: createUuid(),
    table: params.table,
    rowId: params.rowId ?? createUuid(),
    operation: params.operation,
    payload: params.payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
    lastError: null,
  };

  useOutboxStore.getState().enqueue(item);
  if (currentlyOnline) {
    void flushOutbox(params.executor);
  }
  return item;
}

export async function flushOutbox(executor: OutboxExecutor = defaultExecutor): Promise<void> {
  const store = useOutboxStore.getState();
  if (store.isFlushing || !currentlyOnline || store.items.length === 0) return;

  store.setFlushing(true);
  try {
    while (true) {
      const currentItems = useOutboxStore.getState().items;
      if (currentItems.length === 0) {
        useOutboxStore.getState().markSynced();
        break;
      }

      const nextItem = currentItems[0];
      try {
        const { error } = await executor(nextItem);
        if (error) {
          useOutboxStore.getState().markAttemptFailed(nextItem.opId, error.message);
          scheduleRetry(nextItem.attempts + 1, executor);
          break;
        }
        useOutboxStore.getState().removeOp(nextItem.opId);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Network error';
        useOutboxStore.getState().markAttemptFailed(nextItem.opId, message);
        scheduleRetry(nextItem.attempts + 1, executor);
        break;
      }
    }
  } finally {
    useOutboxStore.getState().setFlushing(false);
  }
}

export function useOutboxSync() {
  const [isOnline, setIsOnline] = useState(currentlyOnline);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      currentlyOnline = online;
      setIsOnline(online);
      if (online) {
        void flushOutbox();
      }
    });
    return () => unsubscribe();
  }, []);

  return { isOnline };
}
