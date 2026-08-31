import type { ReactNode } from "react";

interface PageHeaderProps {
  readonly eyebrow?: string;
  readonly title: string;
  readonly description?: string;
  readonly actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="nash-page-header">
      <div className="nash-page-header__copy">
        {eyebrow ? <p className="nash-page-eyebrow">{eyebrow}</p> : null}
        <h1 className="nash-page-title">{title}</h1>
        {description ? <p className="nash-page-description">{description}</p> : null}
      </div>
      {actions ? <div className="nash-page-header__actions">{actions}</div> : null}
    </header>
  );
}
