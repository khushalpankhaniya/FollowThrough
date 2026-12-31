import type { ReactNode } from 'react';

export interface SectionHeaderProps {
  title: string;
  meta?: string;
  action?: ReactNode;
}

export function SectionHeader({ title, meta, action }: SectionHeaderProps) {
  return (
    <div className="ft-section-header">
      <div>
        <h2 className="ft-section-title">{title}</h2>
        {meta ? <span className="ft-section-meta">{meta}</span> : null}
      </div>
      {action ?? null}
    </div>
  );
}
