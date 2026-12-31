import { beforeEach, describe, expect, it } from 'vitest';
import { tasksQueryKey } from '../features/tasks/queries';
import {
  applyImportedBundle,
  buildExportBundle,
  parseAndValidateBackup,
} from '../lib/exportImport';
import { queryClient } from '../lib/queryClient';
import { useOutboxStore } from '../store/outboxStore';

describe('JSON Export & Import', () => {
  beforeEach(() => {
    queryClient.clear();
    useOutboxStore.getState().clearAll();
  });

  it('exports current data, validates JSON, and rejects invalid backups without wiping state', () => {
    queryClient.setQueryData(tasksQueryKey, [
      {
        id: 't-exp-1',
        list_id: null,
        title: 'Exported task',
        notes: null,
        status: 'open',
        priority: 'normal',
        scheduled_date: null,
        scheduled_time: null,
        reminder_at: null,
        duration_minutes: null,
        checklist: [],
        parent_id: null,
        move_count: 0,
        completed_at: null,
        archived_at: null,
        deleted_at: null,
        created_at: '2026-03-10T00:00:00Z',
        updated_at: '2026-03-10T00:00:00Z',
      },
    ]);

    const bundle = buildExportBundle(queryClient);
    expect(bundle.schemaVersion).toBe(1);
    expect(bundle.tasks).toHaveLength(1);

    expect(() => parseAndValidateBackup('{"schemaVersion":99}')).toThrow();

    const parsed = parseAndValidateBackup(JSON.stringify(bundle));
    queryClient.clear();
    applyImportedBundle(queryClient, parsed);

    expect(queryClient.getQueryData(tasksQueryKey)).toHaveLength(1);
    expect(useOutboxStore.getState().items).toHaveLength(1);
  });
});
