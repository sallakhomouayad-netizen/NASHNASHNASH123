import type { ReactNode } from "react";
import { AdminNavigationPanel } from "./admin-navigation-panel";

interface AdminShellProps {
  readonly children: ReactNode;
}

export function AdminShell({ children }: AdminShellProps) {
  return (
    <div className="nash-admin-shell">
      <a className="nash-skip-link" href="#admin-main-content">
        Skip to main content
      </a>
      <AdminNavigationPanel />
      <div className="nash-admin-main">
        <main id="admin-main-content" className="nash-admin-main__content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
