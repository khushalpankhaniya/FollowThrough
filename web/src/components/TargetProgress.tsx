import { ProgressBar } from './ProgressBar';

export interface TargetProgressProps {
  label: string;
  completed: number;
  target: number;
}

export function TargetProgress({ label, completed, target }: TargetProgressProps) {
  const capped = Math.min(completed, target);
  const extra = completed > target ? completed - target : 0;
  const countText =
    extra > 0 ? `${capped} of ${target} done (+${extra} extra)` : `${capped} of ${target} done`;

  return (
    <div className="ft-target-progress">
      <div className="ft-target-progress__row">
        <span className="ft-target-progress__label">{label}</span>
        <span className="ft-target-progress__count">{countText}</span>
      </div>
      <ProgressBar value={capped} max={target} label={label} />
    </div>
  );
}
