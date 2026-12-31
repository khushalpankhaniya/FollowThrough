import { AlertCircle } from 'lucide-react';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  description: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  description,
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="ft-state-card" role="alert">
      <div className="ft-state-card__icon ft-state-card__icon--warning" aria-hidden="true">
        <AlertCircle size={24} strokeWidth={2} />
      </div>
      <h3 className="ft-state-card__title">{title}</h3>
      <p className="ft-state-card__description">{description}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
