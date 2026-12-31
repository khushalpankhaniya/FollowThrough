import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import type { OutboxTableName } from '../types/database';

export type OutboxOperation = 'upsert' | 'update' | 'delete';

export interface OutboxItem {
  opId: string;
  table: OutboxTableName;
  rowId: string;
  operation: OutboxOperation;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError: string | null;
}

interface OutboxState {
  items: OutboxItem[];
  isFlushing: boolean;
  lastSyncedAt: string | null;
  hydrate: () => Promise<void>;
  enqueue: (item: OutboxItem) => void;
  markAttemptFailed: (opId: string, errorMessage: string) => void;
  removeOp: (opId: string) => void;
  setFlushing: (flushing: boolean) => void;
  markSynced: () => void;
  clearAll: () => void;
}

const OUTBOX_KEY = 'ft_outbox_v1';
const LAST_SYNCED_KEY = 'ft_last_synced_at_v1';

export const useOutboxStore = create<OutboxState>((set) => ({
  items: [],
  isFlushing: false,
  lastSyncedAt: null,
  hydrate: async () => {
    try {
      const [rawOutbox, rawSynced] = await Promise.all([
        AsyncStorage.getItem(OUTBOX_KEY),
        AsyncStorage.getItem(LAST_SYNCED_KEY),
      ]);
      const parsed: unknown = rawOutbox ? JSON.parse(rawOutbox) : [];
      set({
        items: Array.isArray(parsed) ? (parsed as OutboxItem[]) : [],
        lastSyncedAt: rawSynced ?? null,
      });
    } catch {
      // Ignore storage errors
    }
  },
  enqueue: (item) =>
    set((state) => {
      const next = [...state.items, item];
      void AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(next));
      return { items: next };
    }),
  markAttemptFailed: (opId, errorMessage) =>
    set((state) => {
      const next = state.items.map((item) =>
        item.opId === opId
          ? { ...item, attempts: item.attempts + 1, lastError: errorMessage }
          : item,
      );
      void AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(next));
      return { items: next };
    }),
  removeOp: (opId) =>
    set((state) => {
      const next = state.items.filter((item) => item.opId !== opId);
      void AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(next));
      return { items: next };
    }),
  setFlushing: (isFlushing) => set({ isFlushing }),
  markSynced: () => {
    const nowIso = new Date().toISOString();
    void AsyncStorage.setItem(LAST_SYNCED_KEY, nowIso);
    set({ lastSyncedAt: nowIso });
  },
  clearAll: () => {
    void AsyncStorage.removeItem(OUTBOX_KEY);
    set({ items: [], isFlushing: false });
  },
}));
