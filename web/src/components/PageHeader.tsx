import type { ReactNode } from 'react';

export interface PageHeaderProps {
  id?: string;
  title: string;
  subtitle?: string;
  status?: ReactNode;
  action?: ReactNode;
}

export function PageHeader({ id, title, subtitle, status, action }: PageHeaderProps) {
  return (
    <header className="ft-page-header">
      <div className="ft-page-header__main">
        <div className="ft-page-header__title-row">
          <h1 id={id} className="ft-page-title">
            {title}
          </h1>
          {status}
        </div>
        {subtitle ? <p className="ft-page-subtitle">{subtitle}</p> : null}
      </div>
      {action ? <div className="ft-page-header__action">{action}</div> : null}
    </header>
  );
}
