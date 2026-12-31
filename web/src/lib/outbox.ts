import { useEffect, useState } from 'react';
import { useOutboxStore, type OutboxItem, type OutboxOperation } from '../store/outboxStore';
import type { OutboxTableName } from '../types/database';
import { getSupabaseClient } from './supabase';
import { createUuid } from './uuid';

export type OutboxExecutor = (item: OutboxItem) => Promise<{ error: { message: string } | null }>;

const COMPOSITE_KEY_TABLES = new Set<OutboxTableName>([
  'daily_plans',
  'daily_focus',
  'weekly_reviews',
]);

const defaultExecutor: OutboxExecutor = async (item) => {
  const supabase = getSupabaseClient();

  // Dynamic table dispatch for the outbox; payload is validated at feature boundaries with Zod.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tableRef = supabase.from(item.table) as any;

  if (item.operation === 'upsert') {
    const rowPayload = COMPOSITE_KEY_TABLES.has(item.table)
      ? item.payload
      : { id: item.rowId, ...item.payload };
    const result = await tableRef.upsert(rowPayload);
    return { error: result.error };
  }

  if (item.operation === 'update') {
    const result = await tableRef.update(item.payload).eq('id', item.rowId);
    return { error: result.error };
  }

  if (item.table === 'daily_focus') {
    const [planDate, posStr] = item.rowId.split(':');
    const result = await tableRef
      .delete()
      .eq('plan_date', planDate)
      .eq('position', Number(posStr));
    return { error: result.error };
  }

  const result = await tableRef.delete().eq('id', item.rowId);
  return { error: result.error };
};

let retryTimer: number | null = null;

function scheduleRetry(attempts: number, executor: OutboxExecutor): void {
  if (typeof window === 'undefined') return;
  if (retryTimer !== null) {
    window.clearTimeout(retryTimer);
  }
  const delayMs = Math.min(30_000, 1000 * Math.pow(2, Math.min(attempts, 5)));
  retryTimer = window.setTimeout(() => {
    retryTimer = null;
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

  if (typeof navigator === 'undefined' || navigator.onLine) {
    void flushOutbox(params.executor);
  }

  return item;
}

export async function flushOutbox(executor: OutboxExecutor = defaultExecutor): Promise<void> {
  const store = useOutboxStore.getState();
  if (store.isFlushing) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (store.items.length === 0) return;

  store.setFlushing(true);
  try {
    // Process in FIFO order; stop on first failure to preserve write ordering.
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

export function useOutboxSync(): { isOnline: boolean } {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    void flushOutbox();

    const handleOnline = () => {
      setIsOnline(true);
      void flushOutbox();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return { isOnline };
}
