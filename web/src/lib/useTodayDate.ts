import { useEffect, useState } from 'react';
import { formatLocalDate } from '../domain/dates';

/**
 * Returns a reactive `Date` for the current local day that automatically
 * refreshes after midnight and when the browser tab becomes visible again.
 */
export function useTodayDate(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const syncIfDayChanged = () => {
      const current = new Date();
      setNow((prev) =>
        formatLocalDate(prev) === formatLocalDate(current) ? prev : current,
      );
    };

    const current = new Date();
    const nextMidnight = new Date(
      current.getFullYear(),
      current.getMonth(),
      current.getDate() + 1,
      0,
      0,
      1,
    );
    const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - current.getTime());

    const timer = window.setTimeout(syncIfDayChanged, msUntilMidnight);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncIfDayChanged();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [now]);

  return now;
}
