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
  storageError: string | null;
  lastSyncedAt: string | null;
  enqueue: (item: OutboxItem) => void;
  markAttemptFailed: (opId: string, errorMessage: string) => void;
  removeOp: (opId: string) => void;
  setFlushing: (flushing: boolean) => void;
  markSynced: () => void;
  clearAll: () => void;
}

const OUTBOX_STORAGE_KEY = 'ft_outbox_v1';
const LAST_SYNCED_KEY = 'ft_last_synced_at_v1';

function readLastSynced(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LAST_SYNCED_KEY);
  } catch {
    return null;
  }
}

function readOutboxFromStorage(): OutboxItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = (parsed as OutboxItem[]).filter(
      (item) =>
        item &&
        typeof item.table === 'string' &&
        item.table !== ('reminders' as string) &&
        item.table !== ('push_subscriptions' as string),
    );
    if (valid.length !== parsed.length) {
      window.localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(valid));
    }
    return valid;
  } catch {
    return [];
  }
}

function writeOutboxToStorage(items: OutboxItem[]): string | null {
  if (typeof window === 'undefined') return null;
  try {
    window.localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(items));
    return null;
  } catch {
    return 'Browser storage is full or blocked. Offline changes are kept in memory only.';
  }
}

export const useOutboxStore = create<OutboxState>((set) => ({
  items: readOutboxFromStorage(),
  isFlushing: false,
  storageError: null,
  lastSyncedAt: readLastSynced(),
  enqueue: (item) =>
    set((state) => {
      const next = [...state.items, item];
      const storageError = writeOutboxToStorage(next);
      return { items: next, storageError };
    }),
  markAttemptFailed: (opId, errorMessage) =>
    set((state) => {
      const next = state.items.map((item) =>
        item.opId === opId
          ? { ...item, attempts: item.attempts + 1, lastError: errorMessage }
          : item,
      );
      const storageError = writeOutboxToStorage(next);
      return { items: next, storageError };
    }),
  removeOp: (opId) =>
    set((state) => {
      const next = state.items.filter((item) => item.opId !== opId);
      const storageError = writeOutboxToStorage(next);
      return { items: next, storageError };
    }),
  setFlushing: (isFlushing) => set({ isFlushing }),
  markSynced: () => {
    const nowIso = new Date().toISOString();
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LAST_SYNCED_KEY, nowIso);
      }
    } catch {
      // Ignore storage errors
    }
    set({ lastSyncedAt: nowIso });
  },
  clearAll: () => {
    writeOutboxToStorage([]);
    set({ items: [], isFlushing: false, storageError: null });
  },
}));
