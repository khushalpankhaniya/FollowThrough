import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="ft-state-card">
      <div className="ft-state-card__icon" aria-hidden="true">
        {icon ?? <Inbox size={24} strokeWidth={2} />}
      </div>
      <h3 className="ft-state-card__title">{title}</h3>
      <p className="ft-state-card__description">{description}</p>
      {action ?? null}
    </div>
  );
}
