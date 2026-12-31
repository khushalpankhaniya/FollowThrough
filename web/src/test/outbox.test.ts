import { beforeEach, describe, expect, it, vi } from 'vitest';
import { enqueueOutboxOp, flushOutbox, type OutboxExecutor } from '../lib/outbox';
import { useOutboxStore } from '../store/outboxStore';

describe('Offline outbox', () => {
  beforeEach(() => {
    useOutboxStore.getState().clearAll();
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('queues offline writes in localStorage and flushes in FIFO order when online', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });

    const first = enqueueOutboxOp({
      table: 'tasks',
      rowId: '11111111-1111-4111-8111-111111111111',
      operation: 'upsert',
      payload: { title: 'First task' },
    });
    const second = enqueueOutboxOp({
      table: 'tasks',
      rowId: '22222222-2222-4222-8222-222222222222',
      operation: 'upsert',
      payload: { title: 'Second task' },
    });

    expect(useOutboxStore.getState().items).toHaveLength(2);
    expect(window.localStorage.getItem('ft_outbox_v1')).toContain(first.rowId);

    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    const executedIds: string[] = [];
    const executor: OutboxExecutor = async (item) => {
      executedIds.push(item.rowId);
      return { error: null };
    };

    await flushOutbox(executor);

    expect(executedIds).toEqual([first.rowId, second.rowId]);
    expect(useOutboxStore.getState().items).toHaveLength(0);
  });

  it('keeps failed operations visible and preserves order on error', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });

    enqueueOutboxOp({
      table: 'tasks',
      rowId: '33333333-3333-4333-8333-333333333333',
      operation: 'upsert',
      payload: { title: 'Failing task' },
    });
    enqueueOutboxOp({
      table: 'tasks',
      rowId: '44444444-4444-4444-8444-444444444444',
      operation: 'upsert',
      payload: { title: 'Queued behind failure' },
    });

    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    const executor: OutboxExecutor = vi.fn().mockResolvedValue({
      error: { message: 'Network timeout' },
    });

    await flushOutbox(executor);

    const items = useOutboxStore.getState().items;
    expect(items).toHaveLength(2);
    expect(items[0].attempts).toBe(1);
    expect(items[0].lastError).toBe('Network timeout');
    expect(executor).toHaveBeenCalledTimes(1);
  });
});
