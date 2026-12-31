import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from './Button';

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

export function PwaUpdateBanner() {
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registrationRef.current = registration;
      void registration.update();
    },
  });

  useEffect(() => {
    const checkForUpdate = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void registrationRef.current?.update();
      }
    };

    const timer = window.setInterval(() => {
      if (navigator.onLine) {
        void registrationRef.current?.update();
      }
    }, UPDATE_CHECK_INTERVAL_MS);

    document.addEventListener('visibilitychange', checkForUpdate);
    window.addEventListener('focus', checkForUpdate);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkForUpdate);
      window.removeEventListener('focus', checkForUpdate);
    };
  }, []);

  if (!needRefresh || dismissed) return null;

  const handleUpdate = () => {
    setUpdating(true);
    void updateServiceWorker(true);
  };

  return (
    <div className="ft-sync-banner" role="status" aria-live="polite">
      <div className="ft-sync-banner__text">
        <span>A new version of FollowThrough is available.</span>
      </div>
      <div style={{ display: 'flex', gap: 'var(--ft-space-2)' }}>
        <Button variant="text" onClick={() => setDismissed(true)} disabled={updating}>
          Later
        </Button>
        <Button variant="primary" onClick={handleUpdate} disabled={updating}>
          <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
          {updating ? 'Updating…' : 'Update'}
        </Button>
      </div>
    </div>
  );
}
