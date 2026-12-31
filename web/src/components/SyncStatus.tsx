import { RefreshCw, WifiOff } from 'lucide-react';
import { flushOutbox, useOutboxSync } from '../lib/outbox';
import { useOutboxStore } from '../store/outboxStore';
import { Button } from './Button';

export function SyncStatus() {
  const { isOnline } = useOutboxSync();
  const items = useOutboxStore((s) => s.items);
  const isFlushing = useOutboxStore((s) => s.isFlushing);
  const storageError = useOutboxStore((s) => s.storageError);

  const failedItems = items.filter((item) => item.lastError !== null);

  if (storageError) {
    return (
      <div className="ft-sync-banner ft-sync-banner--warning" role="alert">
        <div className="ft-sync-banner__text">
          <span>{storageError}</span>
        </div>
      </div>
    );
  }

  if (isOnline && items.length === 0) {
    return null;
  }

  if (!isOnline) {
    return (
      <div className="ft-sync-banner" role="status" aria-live="polite">
        <div className="ft-sync-banner__text">
          <WifiOff size={16} strokeWidth={2} aria-hidden="true" />
          <span>
            Offline
            {items.length > 0
              ? ` · Saved on this device (${items.length} waiting to sync)`
              : ' · Viewing saved data'}
          </span>
        </div>
      </div>
    );
  }

  if (failedItems.length > 0) {
    const firstError = failedItems[0].lastError;
    return (
      <div className="ft-sync-banner ft-sync-banner--warning" role="alert">
        <div className="ft-sync-banner__text">
          <span>
            Could not sync {failedItems.length} change(s) yet ({firstError}). Saved locally.
          </span>
        </div>
        <Button variant="secondary" onClick={() => void flushOutbox()}>
          <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="ft-sync-banner" role="status" aria-live="polite">
      <div className="ft-sync-banner__text">
        <span>
          {isFlushing ? 'Syncing changes…' : `${items.length} change(s) waiting to sync`}
        </span>
      </div>
    </div>
  );
}
