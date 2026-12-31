import { Coffee, Feather } from 'lucide-react';
import { Button } from '../../../components';
import type { DayMode, WorkloadSummary } from '../../../domain/workload';

export interface WorkloadBannerProps {
  summary: WorkloadSummary;
  onToggleDayMode: (nextMode: DayMode) => void;
  onOpenMoveSheet: () => void;
}

export function WorkloadBanner({
  summary,
  onToggleDayMode,
  onOpenMoveSheet,
}: WorkloadBannerProps) {
  const isLight = summary.dayMode === 'light';
  const isRest = summary.dayMode === 'rest';

  return (
    <div
      className={`ft-workload ${summary.isOverloaded && !isRest ? 'ft-workload--warning' : ''}`}
      role={summary.isOverloaded && !isRest ? 'status' : undefined}
    >
      <div className="ft-workload__info">
        <p className="ft-workload__title">
          {isRest
            ? 'Rest day · Routines optional'
            : `${summary.plannedMinutes} of ${summary.effectiveCapacity} min planned${isLight ? ' · Light day' : ''}`}
        </p>
        <p className="ft-workload__meta">
          {isRest
            ? 'No planned workload today; missed routines will not be counted.'
            : summary.isOverloaded
              ? 'Today looks fuller than your target capacity.'
              : 'Capacity is realistic for today.'}
          {!isRest && summary.unestimatedCount > 0
            ? ` · ${summary.unestimatedCount} item(s) without duration`
            : ''}
        </p>
      </div>

      <div className="ft-workload__actions">
        <Button
          variant={isLight ? 'primary' : 'secondary'}
          aria-pressed={isLight}
          onClick={() => onToggleDayMode(isLight ? 'normal' : 'light')}
        >
          <Feather size={16} strokeWidth={2} aria-hidden="true" />
          Light day
        </Button>

        <Button
          variant={isRest ? 'primary' : 'secondary'}
          aria-pressed={isRest}
          onClick={() => onToggleDayMode(isRest ? 'normal' : 'rest')}
        >
          <Coffee size={16} strokeWidth={2} aria-hidden="true" />
          Rest day
        </Button>

        {summary.isOverloaded || isLight || isRest ? (
          <Button variant="secondary" onClick={onOpenMoveSheet}>
            Move items
          </Button>
        ) : null}
      </div>
    </div>
  );
}
